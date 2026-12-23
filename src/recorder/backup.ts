import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { TrackKind } from "@/lib/recording";
import { STORAGE_NAME } from "@/lib/storage-name";

/**
 * A copy of every recording in progress, kept in IndexedDB until the server
 * confirms it. This is what survives a crashed tab or a lost connection.
 */
export type BackupSession = {
  id: string;
  tracks: TrackKind[];
  startedAt: number;
  durationMs: number;
  cameraOffsetMs: number;
};

type Chunk = { sessionId: string; track: TrackKind; data: Blob };

interface BackupSchema extends DBSchema {
  sessions: { key: string; value: BackupSession };
  chunks: { key: number; value: Chunk; indexes: { bySession: string } };
}

let database: Promise<IDBPDatabase<BackupSchema>> | undefined;

function open() {
  database ??= openDB<BackupSchema>(STORAGE_NAME, 1, {
    upgrade(db) {
      db.createObjectStore("sessions", { keyPath: "id" });
      const chunks = db.createObjectStore("chunks", { autoIncrement: true });
      chunks.createIndex("bySession", "sessionId");
    },
  });
  return database;
}

export async function saveSession(session: BackupSession) {
  await (await open()).put("sessions", session);
}

/** Saves a chunk and the running length together, so they always agree. */
export async function saveChunk(session: BackupSession, track: TrackKind, data: Blob) {
  const tx = (await open()).transaction(["sessions", "chunks"], "readwrite");
  await Promise.all([
    tx.objectStore("sessions").put(session),
    tx.objectStore("chunks").add({ sessionId: session.id, track, data }),
    tx.done,
  ]);
}

/** Every saved chunk in the order it was recorded. */
export async function readChunks(sessionId: string) {
  return (await open()).getAllFromIndex("chunks", "bySession", sessionId);
}

export async function deleteSession(sessionId: string) {
  const tx = (await open()).transaction(["sessions", "chunks"], "readwrite");
  await tx.objectStore("sessions").delete(sessionId);
  let cursor = await tx.objectStore("chunks").index("bySession").openCursor(sessionId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

const lockName = (sessionId: string) => `${STORAGE_NAME}:${sessionId}`;

/**
 * Marks a session as in use by this tab. The browser drops the lock if the tab
 * dies, which is how another tab knows the recording needs rescuing.
 */
export function holdSession(sessionId: string): () => void {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  void navigator.locks?.request(lockName(sessionId), () => held);
  return release;
}

export async function findInterruptedSessions(): Promise<BackupSession[]> {
  const sessions = await (await open()).getAll("sessions");
  const locks = await navigator.locks?.query();
  const inUse = new Set(locks?.held?.map((lock) => lock.name));
  const abandoned = sessions.filter((session) => !inUse.has(lockName(session.id)));
  // Closed before any video was captured, so there is nothing to offer back.
  const empty = abandoned.filter((session) => session.durationMs === 0);
  await Promise.all(empty.map((session) => deleteSession(session.id)));
  return abandoned.filter((session) => session.durationMs > 0);
}

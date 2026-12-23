import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { Comment } from "@/lib/recording";
import { localDataDir } from "../config";
import type { Store, StoredRecording } from "./types";

const recordingsDir = path.join(localDataDir, "recordings");
const commentsDir = path.join(localDataDir, "comments");

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Writes beside the target then renames, so a reader never sees half a file. */
async function writeJson(file: string, value: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const draft = `${file}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(draft, JSON.stringify(value, null, 2));
  await fs.rename(draft, file);
}

const recordingFile = (id: string) => path.join(recordingsDir, `${id}.json`);
const commentsFile = (id: string) => path.join(commentsDir, `${id}.json`);

/** Changes run one at a time, so two at once can't overwrite each other. */
let lastChange: Promise<unknown> = Promise.resolve();
function inTurn(change: () => Promise<void>) {
  const result = lastChange.then(change);
  lastChange = result.catch(() => undefined);
  return result;
}

/** JSON files on disk, so the app runs with no accounts or keys. */
export const localStore: Store = {
  insertRecording: (recording) => writeJson(recordingFile(recording.id), recording),

  findRecording: (id) => readJson<StoredRecording>(recordingFile(id)),

  async listRecordings(ownerId) {
    await fs.mkdir(recordingsDir, { recursive: true });
    const files = (await fs.readdir(recordingsDir)).filter((name) => name.endsWith(".json"));
    const all = await Promise.all(
      files.map((name) => readJson<StoredRecording>(path.join(recordingsDir, name))),
    );
    return all
      .filter((recording) => recording !== null)
      .filter((recording) => recording.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  updateRecording: (id, changes) =>
    inTurn(async () => {
      const recording = await readJson<StoredRecording>(recordingFile(id));
      if (recording) await writeJson(recordingFile(id), { ...recording, ...changes });
    }),

  async deleteRecording({ id }) {
    await fs.rm(recordingFile(id), { force: true });
    await fs.rm(commentsFile(id), { force: true });
  },

  insertComment: (recordingId, comment) =>
    inTurn(async () => {
      const comments = (await readJson<Comment[]>(commentsFile(recordingId))) ?? [];
      await writeJson(commentsFile(recordingId), [...comments, comment]);
    }),

  async listComments(recordingId) {
    const comments = (await readJson<Comment[]>(commentsFile(recordingId))) ?? [];
    return comments.sort((a, b) => a.atMs - b.atMs);
  },
};

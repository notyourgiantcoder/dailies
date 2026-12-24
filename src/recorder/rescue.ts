import { api, ApiError } from "@/lib/api";
import type { TrackKind } from "@/lib/recording";
import { type BackupSession, deleteSession, holdSession, readChunks } from "./backup";
import { finishUploads, keepFiles, TrackUploader } from "./track-uploader";

/**
 * Uploads a recording again from its local backup, to the link it already has.
 * Used after a crash and when a live upload fails.
 */
export async function rescueSession(session: BackupSession) {
  const release = holdSession(session.id);
  try {
    const existing = await api.getRecording(session.id);
    if (existing.status !== "ready") {
      const uploaders = new Map<TrackKind, TrackUploader>(
        session.tracks.map((track) => [track, new TrackUploader(session.id, track)]),
      );
      for (const chunk of await readChunks(session.id)) {
        uploaders.get(chunk.track)?.push(chunk.data);
      }
      await api.completeRecording(session.id, {
        parts: await finishUploads([...uploaders.values()], session.durationMs),
        durationMs: session.durationMs,
        cameraOffsetMs: session.cameraOffsetMs,
      });
      await keepFiles(session.id, [...uploaders.values()]);
    }
    await deleteSession(session.id);
  } finally {
    release();
  }
}

export async function discardSession(session: BackupSession) {
  await api.deleteRecording(session.id).catch((error) => {
    // Already gone from the server, so only the local copy is left to clear.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  });
  await deleteSession(session.id);
}

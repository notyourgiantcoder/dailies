import "server-only";
import {
  IMAGE_KINDS,
  PART_SIZE,
  TRACK_KINDS,
  type UploadedPart,
  type UploadTarget,
} from "@/lib/recording";
import { TRIAL } from "@/lib/trial";
import { activeStorage } from "./accounts";
import { HttpError } from "./http";
import { storage as blimpStorage } from "./storage";
import type { VideoStorage } from "./storage/types";
import { forgetReactions } from "./reactions";
import { store, type StoredRecording } from "./store";

/**
 * Free videos live in Blimp's own space until they expire or move to their owner's storage.
 * An index lists them, so expired ones can be swept without reading everyone's recordings.
 */

type TrialIndex = { ids: string[]; sweptAt?: number };
const INDEX = "trials/index";
const SWEEP_EVERY_MS = 60 * 60 * 1000;
/** Longer than a function may run, so a move that died doesn't hold the lock forever. */
const MOVE_TAKES_AT_MOST_MS = 15 * 60 * 1000;

const storageKey = (id: string, kind: string) => `${id}/${kind}`;
const isExpired = (recording: StoredRecording, now = Date.now()) =>
  Boolean(recording.expiresAt && Date.parse(recording.expiresAt) <= now);

export async function rememberTrial(id: string) {
  await store.changeDoc<TrialIndex>(INDEX, (index) => ({
    ...index,
    ids: [...new Set([...(index?.ids ?? []), id])],
  }));
}

async function forgetTrials(ids: string[]) {
  if (ids.length === 0) return;
  await store.changeDoc<TrialIndex>(INDEX, (index) => ({
    ...index,
    ids: (index?.ids ?? []).filter((id) => !ids.includes(id)),
  }));
}

/** Deletes a free video's files from Blimp's space, and the recording itself. */
async function removeTrial(recording: StoredRecording) {
  for (const kind of [...TRACK_KINDS, ...IMAGE_KINDS, "audio"]) {
    await blimpStorage.remove(storageKey(recording.id, kind)).catch(() => undefined);
  }
  await store.deleteRecording(recording);
  await forgetReactions(recording.id);
}

/**
 * Deletes free videos whose time is up. Runs at most once an hour, when someone records or
 * opens their library, which is exactly when the space matters.
 */
export async function sweepExpiredTrials({ force = false } = {}) {
  const index = await store.readDoc<TrialIndex>(INDEX);
  if (!index?.ids.length) return;
  if (!force && index.sweptAt && Date.now() - index.sweptAt < SWEEP_EVERY_MS) return;
  await store.changeDoc<TrialIndex>(INDEX, (current) => ({
    ids: current?.ids ?? [],
    sweptAt: Date.now(),
  }));
  const done: string[] = [];
  for (const id of index.ids) {
    const recording = await store.findRecording(id);
    if (!recording || !recording.expiresAt) done.push(id);
    else if (isExpired(recording)) {
      await removeTrial(recording);
      done.push(id);
    }
  }
  await forgetTrials(done);
}

/** A free video someone opens after its time is up goes there and then. */
export async function dropIfExpired(recording: StoredRecording) {
  if (!isExpired(recording)) return false;
  await removeTrial(recording);
  await forgetTrials([recording.id]);
  return true;
}

/**
 * Says politely why there's no room for another free video or screenshot, or returns quietly.
 * Each has its own allowance, so screenshots never use up someone's free recordings.
 */
export async function checkTrialRoom(ownerId: string, kind: StoredRecording["kind"] = "video") {
  await sweepExpiredTrials();
  const mine = (await store.listRecordings(ownerId)).filter(
    (recording) =>
      recording.expiresAt && !isExpired(recording) && (recording.kind ?? "video") === kind,
  );
  if (kind === "screenshot" && mine.length >= TRIAL.maxScreenshots) {
    throw new HttpError(
      409,
      `You've used all ${TRIAL.maxScreenshots} free screenshots. Connect your Google Drive or a storage bucket to keep taking them, and your free ones will move there too.`,
    );
  }
  if (kind === "video" && mine.length >= TRIAL.maxVideos) {
    throw new HttpError(
      409,
      `You've used all ${TRIAL.maxVideos} free recordings. Connect your Google Drive or a storage bucket to keep recording, and your free videos will move there too.`,
    );
  }
  if (!(await blimpStorage.hasRoom())) {
    throw new HttpError(
      409,
      "Blimp's free space is full right now. Connect your Google Drive or a storage bucket to record straight away.",
    );
  }
}

/* Moving free videos to the owner's own storage */

/** Sends one part from the server, as the browser would during a recording. */
async function sendPart(target: UploadTarget, part: Uint8Array, start: number, total: number) {
  const body = part as BodyInit;
  if (target.kind === "drive") {
    const response = await fetch(target.url, {
      method: "PUT",
      headers: { "Content-Range": `bytes ${start}-${start + part.byteLength - 1}/${total}` },
      body,
      redirect: "manual",
    });
    const isLast = start + part.byteLength >= total;
    if (!isLast && response.status === 308) return "";
    if (!response.ok) throw new Error(`Drive refused a part (${response.status})`);
    const file = (await response.json().catch(() => null)) as { id?: string } | null;
    return file?.id ?? "";
  }
  if (target.kind === "url") {
    const response = await fetch(target.url, { method: "PUT", body });
    if (!response.ok) throw new Error(`Storage refused a part (${response.status})`);
    return response.headers.get("etag") ?? "";
  }
  throw new Error("Free videos only move to your own storage.");
}

/** Streams one file from Blimp's space into the target, in the same parts a recording uses. */
async function copyTrack(key: string, mimeType: string, target: VideoStorage) {
  const source = await blimpStorage.open(key, null);
  if (!source?.body) return null;
  const total = Number(source.headers.get("content-length"));
  if (!total) return null;
  const uploadId = await target.startUpload(key, mimeType.split(";")[0]);
  const parts: UploadedPart[] = [];
  let buffered: Uint8Array[] = [];
  let bufferedBytes = 0;
  let sent = 0;
  const flush = async () => {
    const part = new Uint8Array(bufferedBytes);
    let at = 0;
    for (const piece of buffered) {
      part.set(piece, at);
      at += piece.byteLength;
    }
    const partNumber = parts.length + 1;
    const signed = await target.signPart(key, uploadId, partNumber);
    parts.push({ partNumber, etag: await sendPart(signed, part, sent, total) });
    sent += part.byteLength;
    buffered = [];
    bufferedBytes = 0;
  };
  const reader = source.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      // Parts must be the same size, except the last, so pieces are split to fit exactly.
      let piece = value;
      while (piece.byteLength > 0) {
        const room = PART_SIZE - bufferedBytes;
        buffered.push(piece.subarray(0, room));
        bufferedBytes += Math.min(room, piece.byteLength);
        piece = piece.subarray(room);
        if (bufferedBytes === PART_SIZE && sent + bufferedBytes < total) await flush();
      }
    }
    if (done) break;
  }
  if (bufferedBytes > 0) await flush();
  if (!(await target.finishUpload(key, uploadId, parts))) return null;
  return uploadId;
}

async function moveOne(recording: StoredRecording, storageId: string, target: VideoStorage) {
  // A screenshot's picture is saved as a picture, not uploaded in parts like a video.
  const isScreenshot = recording.kind === "screenshot";
  const tracks: StoredRecording["tracks"] = isScreenshot ? recording.tracks : {};
  const pictures = isScreenshot ? ["screen", ...IMAGE_KINDS] : IMAGE_KINDS;
  for (const kind of isScreenshot ? [] : TRACK_KINDS) {
    const track = recording.tracks[kind];
    if (!track) continue;
    const uploadId = await copyTrack(storageKey(recording.id, kind), track.mimeType, target);
    if (!uploadId) throw new Error(`The ${kind} video couldn't be copied.`);
    tracks[kind] = { ...track, uploadId };
  }
  // Pictures are small: a custom background and the link preview.
  for (const kind of pictures) {
    const file = await blimpStorage.open(storageKey(recording.id, kind), null).catch(() => null);
    if (!file?.ok) continue;
    const type = file.headers.get("content-type") ?? "image/png";
    await target.saveImage(storageKey(recording.id, kind), await file.arrayBuffer(), type);
  }
  if (isScreenshot && !(await target.open(storageKey(recording.id, "screen"), null))) {
    throw new Error("The screenshot couldn't be copied.");
  }
  await store.changeRecording(recording.id, (current) => ({
    ...current,
    storageId,
    tracks,
    expiresAt: undefined,
  }));
  for (const kind of [...TRACK_KINDS, ...IMAGE_KINDS, "audio"]) {
    await blimpStorage.remove(storageKey(recording.id, kind)).catch(() => undefined);
  }
}

/**
 * Moves someone's free videos to the storage they've just connected, so they're theirs to
 * keep. Returns how many moved and how many couldn't; those stay free videos and can be tried
 * again.
 */
export async function moveTrialsHome(ownerId: string, siteOrigin: string) {
  const waiting = (await store.listRecordings(ownerId)).filter(
    (recording) => recording.expiresAt && recording.status === "ready" && !isExpired(recording),
  );
  if (waiting.length === 0) return { moved: 0, failed: 0 };
  const home = await activeStorage(ownerId, siteOrigin);
  if (!home) return { moved: 0, failed: waiting.length };

  // One move at a time per person: a second page load while one runs leaves it be.
  const lock = `trials/moving/${ownerId}`;
  let isMine = false;
  await store.changeDoc<{ since: number }>(lock, (current) => {
    isMine = !current || Date.now() - current.since > MOVE_TAKES_AT_MOST_MS;
    return isMine ? { since: Date.now() } : current!;
  });
  if (!isMine) return { moved: 0, failed: 0 };

  const moved: string[] = [];
  for (const recording of waiting) {
    try {
      await moveOne(recording, home.storageId, home.storage);
      moved.push(recording.id);
    } catch (error) {
      console.error(`Couldn't move free video ${recording.id}`, error);
    }
  }
  await forgetTrials(moved);
  await store.changeDoc<{ since: number }>(lock, () => ({ since: 0 }));
  return { moved: moved.length, failed: waiting.length - moved.length };
}

import "server-only";
import { nanoid } from "nanoid";
import type { z } from "zod";
import { DEFAULT_EDIT, readEdit } from "@/lib/edit";
import {
  type completeSchema,
  type createCommentSchema,
  type createRecordingSchema,
  IMAGE_KINDS,
  type ImageKind,
  type MediaKind,
  type Recording,
  TRACK_KINDS,
  type TrackKind,
  type updateRecordingSchema,
} from "@/lib/recording";
import { canSaveRecordings } from "./config";
import { HttpError } from "./http";
import { getOrCreateOwnerId, getOwnerId } from "./owner";
import { storage } from "./storage";
import { store, type StoredRecording } from "./store";

/** Every rule about recordings lives here; routes only parse and respond. */

const storageKey = (id: string, kind: MediaKind) => `${id}/${kind}`;

function toPublic(recording: StoredRecording): Recording {
  const tracks: Recording["tracks"] = {};
  for (const kind of TRACK_KINDS) {
    const track = recording.tracks[kind];
    if (track) tracks[kind] = { mimeType: track.mimeType };
  }
  return {
    id: recording.id,
    kind: recording.kind ?? "video",
    title: recording.title,
    status: recording.status,
    durationMs: recording.durationMs,
    cameraOffsetMs: recording.cameraOffsetMs,
    tracks,
    // Older recordings were saved with fewer settings.
    edit: readEdit(recording.edit, recording.durationMs),
    sharedVersion: recording.sharedVersion,
    createdAt: recording.createdAt,
  };
}

/** Ids become file names, so anything we didn't make ourselves is refused. */
const find = async (id: string) => (/^[\w-]{12}$/.test(id) ? store.findRecording(id) : null);

async function findOrThrow(id: string) {
  const recording = await find(id);
  if (!recording) throw new HttpError(404, "This recording doesn't exist.");
  return recording;
}

async function findOwnedOrThrow(id: string) {
  const [recording, ownerId] = await Promise.all([findOrThrow(id), getOwnerId()]);
  if (recording.ownerId !== ownerId) {
    throw new HttpError(403, "Only the person who recorded this can change it.");
  }
  return recording;
}

function defaultTitle(what: string, date: Date) {
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(date);
  return `${what} from ${day}`;
}

async function refuseWhenFull() {
  if (await storage.hasRoom()) return;
  throw new HttpError(507, "Dailies is full. Delete something from your library to make room.");
}

export async function createRecording(input: z.infer<typeof createRecordingSchema>) {
  await refuseWhenFull();
  const ownerId = await getOrCreateOwnerId();
  const id = nanoid(12);
  const now = new Date();

  const tracks: StoredRecording["tracks"] = {};
  await Promise.all(
    TRACK_KINDS.map(async (kind) => {
      const mimeType = input.tracks[kind];
      if (!mimeType) return;
      // Safari refuses to play a file whose stored type still lists codecs it can't parse.
      const uploadId = await storage.startUpload(storageKey(id, kind), mimeType.split(";")[0]);
      tracks[kind] = { mimeType, uploadId };
    }),
  );

  const recording: StoredRecording = {
    id,
    ownerId,
    kind: "video",
    title: defaultTitle("Recording", now),
    status: "recording",
    durationMs: 0,
    cameraOffsetMs: 0,
    tracks,
    edit: {
      ...DEFAULT_EDIT,
      background: { type: "wallpaper", id: input.backdrop },
      layout: tracks.screen ? "both" : "camera",
    },
    createdAt: now.toISOString(),
  };
  await store.insertRecording(recording);
  return toPublic(recording);
}

/** A screenshot is a recording of one still, so it shares links, comments and edits with videos. */
export async function createScreenshot(image: ArrayBuffer, mimeType: string) {
  await refuseWhenFull();
  const ownerId = await getOrCreateOwnerId();
  const id = nanoid(12);
  const now = new Date();
  await storage.saveImage(storageKey(id, "screen"), image, mimeType);
  const recording: StoredRecording = {
    id,
    ownerId,
    kind: "screenshot",
    title: defaultTitle("Screenshot", now),
    status: "ready",
    durationMs: 0,
    cameraOffsetMs: 0,
    tracks: { screen: { mimeType, uploadId: "" } },
    edit: { ...DEFAULT_EDIT, aspect: "auto", layout: "screen" },
    createdAt: now.toISOString(),
  };
  await store.insertRecording(recording);
  return toPublic(recording);
}

/** Returns a new version, so nobody is shown a cached copy of the old picture. */
export async function saveImage(id: string, kind: ImageKind, image: ArrayBuffer, type: string) {
  await findOwnedOrThrow(id);
  await storage.saveImage(storageKey(id, kind), image, type);
  const version = nanoid(8);
  if (kind === "final") await store.updateRecording(id, { sharedVersion: version });
  return { version };
}

export async function signPart(id: string, kind: TrackKind, partNumber: number) {
  const recording = await findOwnedOrThrow(id);
  const track = recording.tracks[kind];
  if (!track) throw new HttpError(400, `This recording has no ${kind} track.`);
  if (recording.status === "ready") throw new HttpError(409, "This recording is already saved.");
  return storage.signPart(storageKey(id, kind), track.uploadId, partNumber);
}

/** Safe to call twice: a retry after a lost response just returns the recording. */
export async function completeRecording(id: string, input: z.infer<typeof completeSchema>) {
  const recording = await findOwnedOrThrow(id);
  if (recording.status === "ready") return toPublic(recording);

  await Promise.all(
    TRACK_KINDS.map(async (kind) => {
      const track = recording.tracks[kind];
      if (!track) return;
      const parts = input.parts[kind] ?? [];
      const saved = await storage.finishUpload(storageKey(id, kind), track.uploadId, parts);
      if (!saved) throw new HttpError(409, `The ${kind} video hasn't finished uploading.`);
    }),
  );

  const { durationMs, cameraOffsetMs } = input;
  const changes = { durationMs, cameraOffsetMs, status: "ready" as const };
  await store.updateRecording(id, changes);
  return toPublic({ ...recording, ...changes });
}

export async function getRecording(id: string) {
  const [recording, ownerId] = await Promise.all([find(id), getOwnerId()]);
  if (!recording) return null;
  return { recording: toPublic(recording), isOwner: recording.ownerId === ownerId };
}

export async function listOwnRecordings() {
  const ownerId = await getOwnerId();
  if (!ownerId || !canSaveRecordings) return [];
  const recordings = await store.listRecordings(ownerId);
  return recordings.filter((recording) => recording.status === "ready").map(toPublic);
}

export async function updateRecording(id: string, changes: z.infer<typeof updateRecordingSchema>) {
  await findOwnedOrThrow(id);
  await store.updateRecording(id, changes);
}

export async function deleteRecording(id: string) {
  const recording = await findOwnedOrThrow(id);
  // Includes files that may not exist, such as a background that was swapped out.
  for (const kind of [...TRACK_KINDS, ...IMAGE_KINDS]) await storage.remove(storageKey(id, kind));
  await store.deleteRecording(recording);
}

export async function getPlaybackUrl(id: string, kind: TrackKind) {
  const recording = await findOrThrow(id);
  if (!recording.tracks[kind] || recording.status !== "ready" || recording.kind === "screenshot") {
    throw new HttpError(404, "This video isn't ready yet.");
  }
  return storage.playbackUrl(storageKey(id, kind));
}

export async function openMedia(id: string, kind: MediaKind) {
  const recording = await findOrThrow(id);
  // The untouched screenshot may show things its owner has blurred out.
  if (recording.kind === "screenshot" && kind !== "final") await findOwnedOrThrow(id);
  const file = await storage.open(storageKey(id, kind));
  if (!file) throw new HttpError(404, "That file isn't here.");
  return file;
}

export async function addComment(id: string, input: z.infer<typeof createCommentSchema>) {
  await findOrThrow(id);
  const comment = { id: nanoid(12), createdAt: new Date().toISOString(), ...input };
  await store.insertComment(id, comment);
  return comment;
}

export const listComments = (id: string) => store.listComments(id);

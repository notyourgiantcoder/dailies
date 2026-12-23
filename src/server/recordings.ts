import "server-only";
import { nanoid } from "nanoid";
import type { z } from "zod";
import {
  type completeSchema,
  type createCommentSchema,
  type createRecordingSchema,
  DEFAULT_EDIT,
  type Recording,
  TRACK_KINDS,
  type TrackKind,
  type updateRecordingSchema,
} from "@/lib/recording";
import { canSaveRecordings } from "./config";
import { HttpError } from "./http";
import { getOrCreateOwnerId, getOwnerId } from "./owner";
import { getStorage } from "./storage";
import { getStore, type StoredRecording } from "./store";

/** Every rule about recordings lives here; routes only parse and respond. */

const storageKey = (id: string, track: TrackKind) => `${id}/${track}`;

function toPublic(recording: StoredRecording): Recording {
  const tracks: Recording["tracks"] = {};
  for (const kind of TRACK_KINDS) {
    const track = recording.tracks[kind];
    if (track) tracks[kind] = { mimeType: track.mimeType };
  }
  return {
    id: recording.id,
    title: recording.title,
    status: recording.status,
    durationMs: recording.durationMs,
    cameraOffsetMs: recording.cameraOffsetMs,
    tracks,
    edit: recording.edit,
    createdAt: recording.createdAt,
  };
}

async function findOrThrow(id: string) {
  const recording = await getStore().findRecording(id);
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

function defaultTitle(date: Date) {
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(date);
  return `Recording from ${day}`;
}

export async function createRecording(input: z.infer<typeof createRecordingSchema>) {
  const ownerId = await getOrCreateOwnerId();
  const id = nanoid(12);
  const now = new Date();

  const tracks: StoredRecording["tracks"] = {};
  for (const kind of TRACK_KINDS) {
    const mimeType = input.tracks[kind];
    if (!mimeType) continue;
    // Safari refuses to play a file whose stored type still lists codecs it can't parse.
    const uploadId = await getStorage().startUpload(storageKey(id, kind), mimeType.split(";")[0]);
    tracks[kind] = { mimeType, uploadId };
  }

  const recording: StoredRecording = {
    id,
    ownerId,
    title: defaultTitle(now),
    status: "recording",
    durationMs: 0,
    cameraOffsetMs: 0,
    tracks,
    edit: { ...DEFAULT_EDIT, backdrop: input.backdrop, layout: tracks.screen ? "both" : "camera" },
    createdAt: now.toISOString(),
  };
  await getStore().insertRecording(recording);
  return toPublic(recording);
}

export async function signPart(id: string, kind: TrackKind, partNumber: number) {
  const recording = await findOwnedOrThrow(id);
  const track = recording.tracks[kind];
  if (!track) throw new HttpError(400, `This recording has no ${kind} track.`);
  if (recording.status === "ready") throw new HttpError(409, "This recording is already saved.");
  return getStorage().signPart(storageKey(id, kind), track.uploadId, partNumber);
}

/** Safe to call twice: a retry after a lost response just returns the recording. */
export async function completeRecording(id: string, input: z.infer<typeof completeSchema>) {
  const recording = await findOwnedOrThrow(id);
  if (recording.status === "ready") return toPublic(recording);

  for (const kind of TRACK_KINDS) {
    const track = recording.tracks[kind];
    if (!track) continue;
    const saved = await getStorage().finishUpload(storageKey(id, kind), track.uploadId);
    if (!saved) throw new HttpError(409, `The ${kind} video hasn't finished uploading.`);
  }

  const changes = { ...input, status: "ready" as const };
  await getStore().updateRecording(id, changes);
  return toPublic({ ...recording, ...changes });
}

export async function getRecording(id: string) {
  const [recording, ownerId] = await Promise.all([getStore().findRecording(id), getOwnerId()]);
  if (!recording) return null;
  return { recording: toPublic(recording), isOwner: recording.ownerId === ownerId };
}

export async function listOwnRecordings() {
  const ownerId = await getOwnerId();
  if (!ownerId || !canSaveRecordings) return [];
  const recordings = await getStore().listRecordings(ownerId);
  return recordings.filter((recording) => recording.status === "ready").map(toPublic);
}

export async function updateRecording(id: string, changes: z.infer<typeof updateRecordingSchema>) {
  await findOwnedOrThrow(id);
  await getStore().updateRecording(id, changes);
}

export async function deleteRecording(id: string) {
  const recording = await findOwnedOrThrow(id);
  for (const kind of TRACK_KINDS) {
    const track = recording.tracks[kind];
    if (track) await getStorage().remove(storageKey(id, kind), track.uploadId);
  }
  await getStore().deleteRecording(id);
}

export async function getPlaybackUrl(id: string, kind: TrackKind) {
  const recording = await findOrThrow(id);
  if (!recording.tracks[kind] || recording.status !== "ready") {
    throw new HttpError(404, "This video isn't ready yet.");
  }
  return getStorage().playbackUrl(storageKey(id, kind));
}

export async function addComment(id: string, input: z.infer<typeof createCommentSchema>) {
  await findOrThrow(id);
  const comment = { id: nanoid(12), createdAt: new Date().toISOString(), ...input };
  await getStore().insertComment(id, comment);
  return comment;
}

export const listComments = (id: string) => getStore().listComments(id);

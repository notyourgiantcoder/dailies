import "server-only";
import { nanoid } from "nanoid";
import { headers } from "next/headers";
import { after } from "next/server";
import type { z } from "zod";
import { DEFAULT_EDIT, readEdit } from "@/lib/edit";
import type { FreshVideo, Seen } from "@/lib/fresh";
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
  type ViewerSettings,
  viewerSettingsOf,
} from "@/lib/recording";
import { TRIAL, trialExpiry } from "@/lib/trial";
import { activeStorage, storageFor } from "./accounts";
import { canSaveRecordings, freeVideosOn } from "./config";
import { HttpError } from "./http";
import { claimLegacyRecordings, getOwnerId, requireOwnerId, siteOrigin } from "./owner";
import { canEdit, checkIn, checkOut, freshAccess, ownerOf, saveEdit, teamNameOf } from "./teams";
import { storage as blimpStorage, readyFreeStorage } from "./storage";
import { forgetFromPlaylists } from "./playlists";
import { forgetReactions, listReactions } from "./reactions";
import { store, type StoredRecording } from "./store";
import {
  checkTrialRoom,
  dropIfExpired,
  moveTrialsHome,
  rememberTrial,
  sweepExpiredTrials,
} from "./trials";

/** Every rule about recordings lives here; routes only parse and respond. */

export const storageKey = (id: string, kind: MediaKind | "audio") => `${id}/${kind}`;

/** A duplicate's video files are the original's, kept under the original's id. */
const filesOf = (recording: StoredRecording, kind: MediaKind) =>
  recording.mediaOf && recording.kind !== "screenshot" && isTrack(kind)
    ? recording.mediaOf
    : recording.id;
const isTrack = (kind: string): kind is TrackKind =>
  (TRACK_KINDS as readonly string[]).includes(kind);

export function toPublic(recording: StoredRecording): Recording {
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
    ai: recording.ai,
    cursor: recording.cursor,
    editVersion: recording.editVersion ?? 0,
    expiresAt: recording.expiresAt,
    posterVersion: recording.posterVersion,
    description: recording.description,
    chapters: recording.chapters,
    tags: recording.tags,
    viewer: recording.viewer,
    isPrivate: recording.isPrivate,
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

export async function findOwnedOrThrow(id: string) {
  const [recording, ownerId] = await Promise.all([findOrThrow(id), getOwnerId()]);
  if (recording.ownerId !== ownerId) {
    throw new HttpError(403, "Only the person who recorded this can change it.");
  }
  return recording;
}

/** A private recording opens only for its owner and their team. */
async function mayWatch(recording: StoredRecording) {
  return !recording.isPrivate || canEdit(recording, await getOwnerId());
}

async function findWatchable(id: string) {
  const recording = await findOrThrow(id);
  if (!(await mayWatch(recording))) throw new HttpError(403, "This one is private.");
  return recording;
}

/** Why `getRecording` found nothing: it's there, but private to someone else. */
export const isLocked = async (id: string) => Boolean((await find(id))?.isPrivate);

/** Uses the day it is where the recording was made, which Vercel works out for us. */
async function defaultTitle(what: string, date: Date) {
  const timeZone = (await headers()).get("x-vercel-ip-timezone") ?? undefined;
  const format = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone });
  const day = format.format(date);
  return `${what} from ${day}`;
}

/** True while a recording still has the title it was given, whatever time zone made it. */
export function hasDefaultTitle(title: string) {
  return /^Recording from \d{1,2} [A-Z][a-z]+$/.test(title);
}

/**
 * Saves to the person's own storage. Without any, it's a free video in Blimp's own space,
 * kept for a while and moved to their storage once they connect it.
 */
export async function createRecording(input: z.infer<typeof createRecordingSchema>) {
  const ownerId = await requireOwnerId();
  const origin = await siteOrigin();
  const own = await activeStorage(ownerId, origin);
  if (!own && !freeVideosOn) {
    throw new HttpError(409, "Connect Google Drive or a storage bucket to record.");
  }
  if (!own) {
    await checkTrialRoom(ownerId);
    await readyFreeStorage(origin).catch((error: unknown) => {
      console.error("Blimp's free-video bucket isn't working:", error);
      throw new HttpError(
        503,
        "Free recordings aren't working right now. Connect Google Drive or a storage bucket to record.",
      );
    });
  }
  const { storageId, storage } = own ?? { storageId: undefined, storage: blimpStorage };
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
    storageId,
    kind: "video",
    title: await defaultTitle("Recording", now),
    status: "recording",
    durationMs: 0,
    cameraOffsetMs: 0,
    tracks,
    edit: {
      ...DEFAULT_EDIT,
      background: { type: "wallpaper", id: input.backdrop },
      layout: tracks.screen ? "both" : "camera",
      camera: { ...DEFAULT_EDIT.camera, effects: input.effects ?? DEFAULT_EDIT.camera.effects },
    },
    isPrivate: input.isPrivate || undefined,
    createdAt: now.toISOString(),
    ...(own ? {} : { expiresAt: trialExpiry(now) }),
  };
  await store.insertRecording(recording);
  if (!own) await rememberTrial(id);
  return toPublic(recording);
}

/**
 * Saves a screenshot from the desktop app to its owner's storage, ready to mark up. Without any,
 * it's a free one in Blimp's own space, kept for a while like a free video and moved to their
 * storage once they connect it.
 */
export async function createScreenshot(image: ArrayBuffer, mimeType: string, isPrivate = false) {
  const ownerId = await requireOwnerId();
  const origin = await siteOrigin();
  const own = await activeStorage(ownerId, origin);
  if (!own && !freeVideosOn) {
    throw new HttpError(
      409,
      "Screenshots are saved to your own storage. Connect Google Drive or a storage bucket to take one.",
    );
  }
  if (!own) {
    await checkTrialRoom(ownerId, "screenshot");
    await readyFreeStorage(origin).catch((error: unknown) => {
      console.error("Blimp's free bucket isn't working:", error);
      throw new HttpError(
        503,
        "Free screenshots aren't working right now. Connect Google Drive or a storage bucket to take one.",
      );
    });
  }
  const { storageId, storage } = own ?? { storageId: undefined, storage: blimpStorage };
  const id = nanoid(12);
  const now = new Date();
  await storage.saveImage(storageKey(id, "screen"), image, mimeType);
  const recording: StoredRecording = {
    id,
    ownerId,
    storageId,
    kind: "screenshot",
    title: await defaultTitle("Screenshot", now),
    status: "ready",
    durationMs: 0,
    cameraOffsetMs: 0,
    tracks: { screen: { mimeType, uploadId: "" } },
    edit: { ...DEFAULT_EDIT, aspect: "auto", layout: "screen" },
    isPrivate: isPrivate || undefined,
    createdAt: now.toISOString(),
    ...(own ? {} : { expiresAt: trialExpiry(now) }),
  };
  await store.insertRecording(recording);
  if (!own) await rememberTrial(id);
  return toPublic(recording);
}

/** Returns a new version, so nobody is shown a cached copy of the old picture. */
export async function saveImage(id: string, kind: ImageKind, image: ArrayBuffer, type: string) {
  const recording = await findOwnedOrThrow(id);
  const storage = await storageFor(recording);
  await storage.saveImage(storageKey(id, kind), image, type);
  const version = nanoid(8);
  if (kind === "final") await store.updateRecording(id, { sharedVersion: version });
  if (kind === "poster") await store.updateRecording(id, { posterVersion: version });
  return { version };
}

export async function signPart(id: string, kind: TrackKind, partNumber: number) {
  const recording = await findOwnedOrThrow(id);
  const track = recording.tracks[kind];
  if (!track) throw new HttpError(400, `This recording has no ${kind} track.`);
  if (recording.status === "ready") throw new HttpError(409, "This recording is already saved.");
  if (recording.expiresAt && partNumber > TRIAL.maxParts) {
    throw new HttpError(413, `Free recordings stop at ${TRIAL.maxMs / 60_000} minutes.`);
  }
  const storage = await storageFor(recording);
  return storage.signPart(storageKey(id, kind), track.uploadId, partNumber);
}

/** Safe to call twice: a retry after a lost response just returns the recording. */
export async function completeRecording(id: string, input: z.infer<typeof completeSchema>) {
  const recording = await findOwnedOrThrow(id);
  if (recording.status === "ready") return toPublic(recording);

  const storage = await storageFor(recording);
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
  if (!recording || (await dropIfExpired(recording))) return null;
  const isOwner = recording.ownerId === ownerId;
  const mayEdit = isOwner || (await canEdit(recording, ownerId));
  if (recording.isPrivate && !mayEdit) return null;
  return {
    recording: forViewer(toPublic(recording), mayEdit),
    isOwner,
    /** The owner, or someone in the team it's shared with. */
    canEdit: mayEdit,
    teamName: await teamNameOf(recording),
  };
}

/** Leaves out what the owner turned off for people watching. Subtitles still need the words. */
function forViewer(recording: Recording, mayEdit: boolean): Recording {
  if (mayEdit || viewerSettingsOf(recording).notes || !recording.ai) return recording;
  return { ...recording, ai: { ...recording.ai, summary: undefined, transcript: undefined } };
}

/** Whether someone watching may comment or react. Its owner and team always may. */
export async function mayJoinIn(recording: StoredRecording, what: keyof ViewerSettings) {
  if (!recording.isPrivate && viewerSettingsOf(recording)[what]) return true;
  const userId = await getOwnerId();
  return recording.ownerId === userId || (await canEdit(recording, userId));
}

/** Whether the comments or reactions should be shown to whoever is asking. */
export async function isOpenTo(id: string, what: keyof ViewerSettings) {
  const recording = await find(id);
  return recording ? mayJoinIn(recording, what) : false;
}

/** Who made it, by name and picture, shown beside the video. Null if Clerk can't say. */
export async function authorOf(id: string) {
  const recording = await find(id);
  return recording ? ownerOf(recording).catch(() => null) : null;
}

/** For an open page: comments, reactions and people it hasn't seen yet. */
export async function freshVideo(id: string, seen: Seen): Promise<FreshVideo> {
  const [recording, userId] = await Promise.all([findOrThrow(id), getOwnerId()]);
  const access = await freshAccess(recording, userId, seen.people);
  if (recording.isPrivate && !access.canEdit) throw new HttpError(403, "This one is private.");
  const viewer = viewerSettingsOf(recording);
  const [comments, reactions] = await Promise.all([
    access.canEdit || viewer.comments ? store.listComments(id) : null,
    access.canEdit || viewer.reactions ? listReactions(id) : null,
  ]);
  return {
    ...access,
    comments: comments && comments.length !== seen.comments ? comments : undefined,
    reactions: reactions && reactions.length !== seen.reactions ? reactions : undefined,
  };
}

/** For an open editor: who else is there, and the edit if someone else changed it. */
export async function checkInLive(id: string, since: number) {
  const [recording, userId] = await Promise.all([findOrThrow(id), requireOwnerId()]);
  if (!(await canEdit(recording, userId))) throw new HttpError(403, "You can't edit this one.");
  return checkIn(recording, userId, since);
}

export async function checkOutLive(id: string) {
  const userId = await requireOwnerId();
  await checkOut(id, userId);
}

export async function listOwnRecordings() {
  const ownerId = await getOwnerId();
  if (!ownerId || !canSaveRecordings) return [];
  await claimLegacyRecordings(ownerId);
  // After the page is sent, so nobody waits: clears out expired free videos, and moves this
  // person's to their own storage if they've connected some since (or a move failed before).
  const origin = await siteOrigin();
  after(async () => {
    await sweepExpiredTrials().catch((error) => console.error(error));
    await moveTrialsHome(ownerId, origin).catch((error) => console.error(error));
  });
  const recordings = (await store.listRecordings(ownerId)).filter(
    (recording) => !recording.expiresAt || Date.parse(recording.expiresAt) > Date.now(),
  );
  return recordings.filter((recording) => recording.status === "ready").map(toPublic);
}

/**
 * Teammates may change how a video looks. Only its owner may rename it or change anything
 * else. Returns the edit's new version when the edit changed.
 */
export async function updateRecording(id: string, changes: z.infer<typeof updateRecordingSchema>) {
  const { edit, ...rest } = changes;
  const [recording, userId] = await Promise.all([findOrThrow(id), getOwnerId()]);
  const isOwner = recording.ownerId === userId;
  if (Object.keys(rest).length > 0 && !isOwner) {
    throw new HttpError(403, "Only the person who recorded this can change it.");
  }
  if (!isOwner && !(await canEdit(recording, userId))) {
    throw new HttpError(403, "Only the person who recorded this, or their team, can change it.");
  }
  if (rest.viewer) rest.viewer = { ...viewerSettingsOf(recording), ...rest.viewer };
  if (Object.keys(rest).length > 0) await store.updateRecording(id, rest);
  if (!edit) return { editVersion: recording.editVersion ?? 0 };
  return { editVersion: await saveEdit(recording, edit, userId!) };
}

export async function deleteRecording(id: string) {
  const recording = await findOwnedOrThrow(id);
  // Disconnected storage can't be cleaned, but the recording can still go.
  const storage = await storageFor(recording).catch(() => null);
  // A duplicate, or the video it was copied from, still plays these files.
  const files = filesOf(recording, "screen");
  const isShared =
    recording.kind !== "screenshot" &&
    (await store.listRecordings(recording.ownerId)).some(
      (other) => other.id !== id && (other.mediaOf ?? other.id) === files,
    );
  // Includes files that may not exist, such as a background that was swapped out.
  for (const kind of [...TRACK_KINDS, ...IMAGE_KINDS, "audio" as const]) {
    if (isTrack(kind) && isShared) continue;
    await storage?.remove(storageKey(isTrack(kind) ? files : id, kind));
  }
  await store.deleteRecording(recording);
  await forgetReactions(id);
  await forgetFromPlaylists(recording.ownerId, id);
}

/**
 * A copy to change separately, with its own link, edit and chapters. Its video plays from the
 * original's files rather than copies of them, which stay until neither needs them.
 */
export async function duplicateRecording(id: string) {
  const source = await findOwnedOrThrow(id);
  if (source.status !== "ready") throw new HttpError(409, "It can be copied once it's ready.");
  if (source.expiresAt) {
    throw new HttpError(
      409,
      "Free videos can't be copied yet. Connect Google Drive or a storage bucket in Settings, and then they can.",
    );
  }
  const copyId = nanoid(12);
  const storage = await storageFor(source);
  // Pictures are small, so each copy gets its own. A screenshot is a picture too.
  const pictures: MediaKind[] =
    source.kind === "screenshot" ? ["screen", ...IMAGE_KINDS] : [...IMAGE_KINDS];
  for (const kind of pictures) {
    const file = await storage.open(storageKey(source.id, kind), null).catch(() => null);
    if (!file?.ok) continue;
    const type = file.headers.get("content-type") ?? "image/png";
    await storage.saveImage(storageKey(copyId, kind), await file.arrayBuffer(), type);
  }
  const copy: StoredRecording = {
    ...source,
    id: copyId,
    title: `${source.title} (copy)`.slice(0, 120),
    mediaOf: source.kind === "screenshot" ? undefined : (source.mediaOf ?? source.id),
    teamId: undefined,
    editedBy: undefined,
    editVersion: 0,
    createdAt: new Date().toISOString(),
  };
  await store.insertRecording(copy);
  return toPublic(copy);
}

export async function getPlaybackUrl(id: string, kind: TrackKind) {
  const recording = await findWatchable(id);
  if (!recording.tracks[kind] || recording.status !== "ready" || recording.kind === "screenshot") {
    throw new HttpError(404, "This video isn't ready yet.");
  }
  const storage = await storageFor(recording);
  return storage.playbackUrl(storageKey(filesOf(recording, kind), kind));
}

export async function openMedia(id: string, kind: MediaKind, range: string | null) {
  const recording = await findWatchable(id);
  // The untouched screenshot may show things its owner has blurred out.
  const isForEveryone = kind === "final" || kind === "poster";
  if (recording.kind === "screenshot" && !isForEveryone) await findOwnedOrThrow(id);
  if (kind === "poster" && !recording.posterVersion)
    throw new HttpError(404, "That file isn't here.");
  const storage = await storageFor(recording);
  const file = await storage.open(storageKey(filesOf(recording, kind), kind), range);
  if (!file) throw new HttpError(404, "That file isn't here.");
  return file;
}

export async function addComment(id: string, input: z.infer<typeof createCommentSchema>) {
  if (!(await mayJoinIn(await findOrThrow(id), "comments"))) {
    throw new HttpError(403, "Comments are turned off for this video.");
  }
  const comment = { id: nanoid(12), createdAt: new Date().toISOString(), ...input };
  await store.insertComment(id, comment);
  return comment;
}

export const listComments = (id: string) => store.listComments(id);

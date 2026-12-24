import "server-only";
import type { Reaction } from "@/lib/reactions";
import { HttpError } from "./http";
import { store, type StoredRecording } from "./store";

type ReactionsDoc = { items: (Reaction & { at: string })[] };

/** Enough for any real audience, and a ceiling for anyone pressing the button all day. */
const MOST_REACTIONS = 2000;
const reactionsDoc = (recordingId: string) => `reactions/${recordingId}`;
const isRecordingId = (id: string) => /^[\w-]{12}$/.test(id);

export async function listReactions(recordingId: string): Promise<Reaction[]> {
  if (!isRecordingId(recordingId)) return [];
  const doc = await store.readDoc<ReactionsDoc>(reactionsDoc(recordingId));
  return (doc?.items ?? []).map(({ emoji, atMs }) => ({ emoji, atMs }));
}

/** Anyone watching can react, as anyone watching can comment, unless the owner turned it off. */
export async function addReaction(
  recordingId: string,
  reaction: Reaction,
  mayJoinIn: (recording: StoredRecording) => Promise<boolean>,
) {
  const recording = isRecordingId(recordingId) ? await store.findRecording(recordingId) : null;
  if (!recording) throw new HttpError(404, "There's no such video.");
  if (!(await mayJoinIn(recording))) {
    throw new HttpError(403, "Reactions are turned off for this video.");
  }
  await store.changeDoc<ReactionsDoc>(reactionsDoc(recordingId), (doc) => {
    const items = doc?.items ?? [];
    if (items.length >= MOST_REACTIONS) return doc!;
    return { items: [...items, { ...reaction, at: new Date().toISOString() }] };
  });
}

export async function forgetReactions(recordingId: string) {
  if (isRecordingId(recordingId)) await store.changeDoc(reactionsDoc(recordingId), () => null);
}

import "server-only";
import { nanoid } from "nanoid";
import type { z } from "zod";
import type { Playlist, updatePlaylistSchema } from "@/lib/playlists";
import { HttpError } from "./http";
import { requireOwnerId } from "./owner";
import { store } from "./store";

/** Each person's playlists, in one small document. */
type PlaylistsDoc = { items: Playlist[] };

const MOST_PLAYLISTS = 100;
const MOST_IN_ONE = 500;
const playlistsDoc = (ownerId: string) => `playlists/${ownerId}`;

export async function listPlaylists(): Promise<Playlist[]> {
  const ownerId = await requireOwnerId();
  return (await store.readDoc<PlaylistsDoc>(playlistsDoc(ownerId)))?.items ?? [];
}

/** Only the owner's own videos go in their playlists. */
async function checkOwnsVideo(ownerId: string, recordingId: string) {
  const recording = await store.findRecording(recordingId);
  if (!recording || recording.ownerId !== ownerId) {
    throw new HttpError(403, "Only your own videos go in your playlists.");
  }
}

export async function createPlaylist(name: string, recordingId?: string) {
  const ownerId = await requireOwnerId();
  if (recordingId) await checkOwnsVideo(ownerId, recordingId);
  const playlist: Playlist = {
    id: nanoid(10),
    name,
    recordingIds: recordingId ? [recordingId] : [],
    createdAt: new Date().toISOString(),
  };
  await store.changeDoc<PlaylistsDoc>(playlistsDoc(ownerId), (doc) => {
    const items = doc?.items ?? [];
    if (items.length >= MOST_PLAYLISTS)
      throw new HttpError(409, "That's as many playlists as fit.");
    return { items: [...items, playlist] };
  });
  return listPlaylists();
}

export async function updatePlaylist(
  playlistId: string,
  change: z.infer<typeof updatePlaylistSchema>,
) {
  const ownerId = await requireOwnerId();
  if ("recordingId" in change && change.isIn) await checkOwnsVideo(ownerId, change.recordingId);
  await store.changeDoc<PlaylistsDoc>(playlistsDoc(ownerId), (doc) => {
    const items = doc?.items ?? [];
    if (!items.some(({ id }) => id === playlistId)) {
      throw new HttpError(404, "That playlist isn't there any more.");
    }
    return {
      items: items.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;
        if ("name" in change) return { ...playlist, name: change.name };
        const others = playlist.recordingIds.filter((id) => id !== change.recordingId);
        if (!change.isIn) return { ...playlist, recordingIds: others };
        if (others.length >= MOST_IN_ONE) throw new HttpError(409, "That playlist is full.");
        return { ...playlist, recordingIds: [...others, change.recordingId] };
      }),
    };
  });
  return listPlaylists();
}

export async function deletePlaylist(playlistId: string) {
  const ownerId = await requireOwnerId();
  await store.changeDoc<PlaylistsDoc>(playlistsDoc(ownerId), (doc) => ({
    items: (doc?.items ?? []).filter(({ id }) => id !== playlistId),
  }));
  return listPlaylists();
}

/** Takes a deleted video out of every playlist. */
export async function forgetFromPlaylists(ownerId: string, recordingId: string) {
  const doc = await store.readDoc<PlaylistsDoc>(playlistsDoc(ownerId));
  if (!doc?.items.some(({ recordingIds }) => recordingIds.includes(recordingId))) return;
  await store.changeDoc<PlaylistsDoc>(playlistsDoc(ownerId), (current) => ({
    items: (current?.items ?? []).map((playlist) => ({
      ...playlist,
      recordingIds: playlist.recordingIds.filter((id) => id !== recordingId),
    })),
  }));
}

/** Every tag on someone's videos, most used first, to pick from. */
export async function listTags() {
  const ownerId = await requireOwnerId();
  const counts = new Map<string, number>();
  for (const recording of await store.listRecordings(ownerId)) {
    for (const tag of recording.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
}

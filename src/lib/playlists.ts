import { z } from "zod";

/** A named list of someone's own videos, in the order they were added. */
export type Playlist = { id: string; name: string; recordingIds: string[]; createdAt: string };

export const playlistNameSchema = z.string().trim().min(1).max(60);

export const createPlaylistSchema = z.object({
  name: playlistNameSchema,
  /** Put this video in it straight away. */
  recordingId: z
    .string()
    .regex(/^[\w-]{12}$/)
    .optional(),
});

export const updatePlaylistSchema = z.union([
  z.object({ name: playlistNameSchema }),
  z.object({ recordingId: z.string().regex(/^[\w-]{12}$/), isIn: z.boolean() }),
]);

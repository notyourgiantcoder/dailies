import { z } from "zod";
import type { Reaction } from "./reactions";
import type { Comment } from "./recording";
import type { TeamView, VideoAccess } from "./team";

/** Keeping an open page up to date: it says what it has, and hears only what's new. */

export const seenSchema = z.object({
  /** How many of each it has. Both only ever grow, so a different number means there's more. */
  comments: z.coerce.number().int().min(0).default(0),
  reactions: z.coerce.number().int().min(0).default(0),
  /** The last `accessKey` or `key` it was given. */
  people: z.string().max(64).default(""),
});
export type Seen = z.infer<typeof seenSchema>;

/** What an open video page hears back. Anything left out hasn't changed. */
export type FreshVideo = {
  comments?: Comment[];
  reactions?: Reaction[];
  /** Whether they can edit it now: an invite may have been accepted since the page opened. */
  canEdit: boolean;
  /** Only for people who can edit. */
  accessKey: string | null;
  access?: VideoAccess;
};

export type FreshTeam = { key: string; team?: TeamView };

/** Adds comments that aren't there yet. The same list comes back when there's nothing to add. */
export function mergeComments(current: Comment[], incoming: Comment[]) {
  const known = new Set(current.map((comment) => comment.id));
  const added = incoming.filter((comment) => !known.has(comment.id));
  if (added.length === 0) return current;
  return [...current, ...added].sort((a, b) => a.atMs - b.atMs);
}

/** The reactions in `after` that weren't in `before`. They have no ids, so they're counted. */
export function addedReactions(before: Reaction[], after: Reaction[]) {
  const keyOf = ({ emoji, atMs }: Reaction) => `${emoji} ${atMs}`;
  const left = new Map<string, number>();
  for (const each of before) left.set(keyOf(each), (left.get(keyOf(each)) ?? 0) + 1);
  return after.filter((each) => {
    const count = left.get(keyOf(each)) ?? 0;
    if (count > 0) left.set(keyOf(each), count - 1);
    return count === 0;
  });
}

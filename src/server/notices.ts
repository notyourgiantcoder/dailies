import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import type { CommentNotice, Notices } from "@/lib/notices";
import { requireOwnerId } from "./owner";
import { store } from "./store";
import { myInvites } from "./teams";

/** Looking further back than this would read a lot to find very little. */
const NEWEST_VIDEOS = 15;
const MOST_COMMENTS = 30;

/** The latest comments other people left on your videos, and invites waiting for you. */
export async function listNotices(): Promise<Notices> {
  const ownerId = await requireOwnerId();
  const [user, recordings, invites] = await Promise.all([
    currentUser(),
    store.listRecordings(ownerId),
    myInvites(),
  ]);
  const ownName = user?.fullName || user?.username;
  const videos = recordings
    .filter(({ kind, status }) => kind !== "screenshot" && status === "ready")
    .slice(0, NEWEST_VIDEOS);
  const comments = await Promise.all(
    videos.map(async ({ id: recordingId, title }): Promise<CommentNotice[]> =>
      (await store.listComments(recordingId))
        // Comments carry only a name, so your own are told apart by it.
        .filter(({ author }) => author !== ownName)
        .map(({ id, author, body, createdAt }) => ({
          id,
          recordingId,
          title,
          author,
          body,
          createdAt,
        })),
    ),
  );
  return {
    comments: comments
      .flat()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MOST_COMMENTS),
    invites,
  };
}

import type { InviteView } from "./team";

/** What happened since you last looked: comments on your videos, and teams you're invited to. */
export type CommentNotice = {
  id: string;
  recordingId: string;
  title: string;
  author: string;
  body: string;
  createdAt: string;
};
export type Notices = { comments: CommentNotice[]; invites: InviteView[] };

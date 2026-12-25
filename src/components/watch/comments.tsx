"use client";

import { useUser } from "@clerk/nextjs";
import { ArrowUp, Clock, MessageSquare } from "lucide-react";
import { type FormEvent, type KeyboardEvent, type Ref, useState } from "react";
import type { Playback } from "@/components/player/playback";
import { usePlaybackState } from "@/components/player/use-playback";
import { TimeAgo } from "@/components/ui/time-ago";
import { api } from "@/lib/api";
import { formatTime } from "@/lib/format";
import type { Clip } from "@/lib/edit";
import type { Comment } from "@/lib/recording";
import { STORAGE_NAME } from "@/lib/storage-name";
import { toWatched } from "@/lib/timeline";

const NAME_KEY = `${STORAGE_NAME}:name`;

function readSavedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Storage is blocked. They'll type their name again next time.
  }
}

/** The list of comments, each a link to its moment. */
export function CommentList({
  comments,
  playback,
  clips,
}: {
  comments: Comment[];
  playback: Playback;
  clips: Clip[];
}) {
  if (comments.length === 0) {
    return (
      <div className="grid min-h-40 flex-1 place-content-center justify-items-center gap-2 rounded-2xl bg-hover/45 px-8 py-10 text-center text-soft">
        <MessageSquare className="size-5" strokeWidth={1.75} />
        <p className="font-medium">No comments yet</p>
        <p className="max-w-56 text-sm">
          Pause at the part you mean and write one. It links there.
        </p>
      </div>
    );
  }
  return (
    <ol className="-mx-2 space-y-0.5">
      {comments.map((comment) => (
        <li key={comment.id} className="step-in">
          <button
            type="button"
            onClick={() => playback.seek(comment.atMs)}
            className="flex w-full gap-3 rounded-xl p-2 text-left transition-colors hover:bg-hover"
          >
            <Initial name={comment.author} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2 text-sm">
                <span className="truncate font-semibold">{comment.author}</span>
                <TimeAgo iso={comment.createdAt} className="shrink-0 text-xs text-soft" />
              </span>
              <span className="mt-0.5 block text-[0.9375rem] break-words whitespace-pre-wrap">
                <span className="mr-1.5 inline-flex translate-y-[-1px] rounded-md bg-accent/10 px-1.5 text-xs font-semibold text-accent-strong tabular-nums">
                  {formatTime(toWatched(clips, comment.atMs))}
                </span>
                {comment.body}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const AVATAR_COLOURS = ["#4f9a0a", "#e0436b", "#1f8a5b", "#d97a1c", "#2b6fd6", "#8a3fb8"];

/** A coloured circle with the first letter, the same colour for the same name. */
function Initial({ name }: { name: string }) {
  let hash = 0;
  for (const letter of name) hash = (hash * 31 + letter.charCodeAt(0)) | 0;
  return (
    <span
      aria-hidden
      style={{ background: AVATAR_COLOURS[Math.abs(hash) % AVATAR_COLOURS.length] }}
      className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white uppercase"
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}

/**
 * "Leave a comment…", pinned to the moment the video is at. Signed-in people comment under
 * their own name; everyone else types one, which is remembered.
 */
export function CommentBox({
  recordingId,
  playback,
  clips,
  onAdded,
  fieldRef,
}: {
  recordingId: string;
  playback: Playback;
  clips: Clip[];
  onAdded: (comment: Comment) => void;
  fieldRef?: Ref<HTMLTextAreaElement>;
}) {
  const { timeMs } = usePlaybackState(playback);
  const { user } = useUser();
  const ownName = user?.fullName || user?.username || null;
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = new FormData(event.currentTarget).get("name");
    const author = (ownName ?? String(typed ?? "")).trim();
    if (!author || !body.trim()) return;
    setIsSending(true);
    setError(null);
    try {
      onAdded(await api.addComment(recordingId, { author, body: body.trim(), atMs: timeMs }));
      if (!ownName) saveName(author);
      setBody("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your comment wasn't sent. Try again.");
    } finally {
      setIsSending(false);
    }
  };

  // Enter sends, as in chat; Shift and Enter starts a new line.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-line bg-panel p-2 shadow-[0_1px_2px_rgb(20_22_28/0.06)] transition-shadow focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10"
    >
      {!ownName && <NameField />}
      <textarea
        ref={fieldRef}
        required
        maxLength={1000}
        rows={2}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={onKeyDown}
        aria-label="Comment"
        placeholder="Leave a comment…"
        className="block w-full resize-none bg-transparent px-2 py-1.5 text-[0.9375rem] placeholder:text-soft focus-visible:outline-none"
      />
      {error && (
        <p role="alert" className="px-2 pb-1 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <span
          title="Your comment links to this moment"
          className="flex h-9 items-center gap-1.5 rounded-xl bg-hover/70 px-2.5 text-sm font-medium tabular-nums"
        >
          <Clock className="size-4 text-soft" />
          {formatTime(toWatched(clips, timeMs))}
        </span>
        <button
          type="submit"
          aria-label="Send comment"
          disabled={isSending || !body.trim()}
          className="glossy grid size-9 place-items-center rounded-xl transition-opacity disabled:opacity-40 [&_svg]:size-[1.125rem]"
        >
          <ArrowUp />
        </button>
      </div>
    </form>
  );
}

/** Filled in after mount, because the server can't know the saved name. */
function NameField() {
  return (
    <input
      ref={(input) => {
        if (input && !input.value) input.value = readSavedName();
      }}
      name="name"
      required
      maxLength={40}
      autoComplete="name"
      aria-label="Your name"
      placeholder="Your name"
      className="mb-1 block w-full border-b border-line bg-transparent px-2 pt-1 pb-2 text-sm font-medium placeholder:text-soft focus-visible:outline-none"
    />
  );
}

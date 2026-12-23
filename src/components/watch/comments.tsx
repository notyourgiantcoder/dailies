"use client";

import { MessageSquare } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { Playback } from "@/components/player/playback";
import { usePlaybackState } from "@/components/player/use-playback";
import { Button } from "@/components/ui/button";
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

export function Comments({
  recordingId,
  comments,
  onAdded,
  playback,
  clips,
}: {
  recordingId: string;
  comments: Comment[];
  onAdded: (comment: Comment) => void;
  playback: Playback;
  clips: Clip[];
}) {
  const { timeMs } = usePlaybackState(playback);

  return (
    <section aria-label="Comments" className="flex min-h-0 flex-1 flex-col">
      {comments.length === 0 ? (
        <div className="grid flex-1 place-content-center gap-1 px-8 py-10 text-center">
          <MessageSquare className="mx-auto mb-2 size-7 text-soft" strokeWidth={1.5} />
          <p className="font-semibold">No comments yet</p>
          <p className="text-sm text-soft">
            Pause at the part you mean and write one. It links to that moment.
          </p>
        </div>
      ) : (
        <ol className="scroll-slim min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {comments.map((comment) => (
            <li key={comment.id}>
              <button
                type="button"
                onClick={() => playback.seek(comment.atMs)}
                className="flex w-full gap-3 rounded-xl p-2 text-left hover:bg-hover"
              >
                <Avatar name={comment.author} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2 text-sm">
                    <span className="truncate font-semibold">{comment.author}</span>
                    <span className="shrink-0 rounded-md bg-accent/10 px-1.5 text-xs font-semibold text-accent tabular-nums">
                      {formatTime(toWatched(clips, comment.atMs))}
                    </span>
                  </span>
                  <span className="mt-0.5 block break-words whitespace-pre-wrap">
                    {comment.body}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <CommentForm
        atLabel={formatTime(toWatched(clips, timeMs))}
        onSubmit={async (author, body) =>
          onAdded(await api.addComment(recordingId, { author, body, atMs: timeMs }))
        }
      />
    </section>
  );
}

const AVATAR_COLOURS = ["#6b43e0", "#e0436b", "#1f8a5b", "#d97a1c", "#2b6fd6", "#8a3fb8"];

/** A coloured circle with the first letter, the same colour for the same name. */
function Avatar({ name }: { name: string }) {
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

function CommentForm({
  atLabel,
  onSubmit,
}: {
  atLabel: string;
  onSubmit: (author: string, body: string) => Promise<void>;
}) {
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    setIsSending(true);
    setError(null);
    try {
      await onSubmit(name, body.trim());
      saveName(name);
      setBody("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your comment wasn't sent. Try again.");
    } finally {
      setIsSending(false);
    }
  };

  const field =
    "w-full rounded-xl border border-line bg-transparent px-3 py-2 placeholder:text-soft focus-visible:outline-offset-0";

  return (
    <form onSubmit={submit} className="space-y-2 border-t border-line p-3">
      <NameField className={field} />
      <textarea
        required
        maxLength={1000}
        rows={2}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        aria-label="Comment"
        placeholder="Write a comment"
        className={`${field} block resize-none`}
      />
      {error && (
        <p role="alert" className="text-sm font-medium">
          {error}
        </p>
      )}
      <Button type="submit" variant="solid" className="w-full" disabled={isSending || !body.trim()}>
        Comment at {atLabel}
      </Button>
    </form>
  );
}

/** Filled in after mount, because the server can't know the saved name. */
function NameField({ className }: { className: string }) {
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
      className={className}
    />
  );
}

"use client";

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
    <section aria-label="Comments" className="mat self-start p-5">
      <h2 className="font-semibold">Comments</h2>
      {comments.length === 0 ? (
        <p className="mt-2 text-sm text-soft">
          Pause at the part you mean and write a comment. It links to that moment.
        </p>
      ) : (
        <ol className="-mx-2 mt-2 max-h-[45dvh] overflow-y-auto">
          {comments.map((comment) => (
            <li key={comment.id}>
              <button
                type="button"
                onClick={() => playback.seek(comment.atMs)}
                className="w-full rounded-xl px-2 py-2 text-left hover:bg-hover"
              >
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-semibold">{comment.author}</span>
                  <span className="tabular-nums underline underline-offset-2">
                    {formatTime(toWatched(clips, comment.atMs))}
                  </span>
                </span>
                <span className="mt-0.5 block break-words whitespace-pre-wrap">{comment.body}</span>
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
    <form onSubmit={submit} className="mt-4 space-y-2">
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

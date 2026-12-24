"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import type { Playback } from "@/components/player/playback";
import { usePlaybackState } from "@/components/player/use-playback";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Clip } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { AiNotes, Chapter, Recording } from "@/lib/recording";
import { toWatched } from "@/lib/timeline";

const CHECK_EVERY_MS = 4000;

/** While AI is still writing, checks back until the notes (and maybe a new title) arrive. */
export function useNotesArriving(recording: Recording, onChange: (recording: Recording) => void) {
  const isWorking = recording.ai?.status === "working";
  useEffect(() => {
    if (!isWorking) return;
    const timer = setInterval(async () => {
      const fresh = await api.getRecording(recording.id).catch(() => null);
      if (fresh && fresh.ai?.status !== "working") onChange(fresh);
    }, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [isWorking, recording.id, onChange]);
}

/**
 * Which note tabs a viewer gets: a transcript only once there is one, and neither when the
 * owner turned them off for viewers.
 */
export function noteTabs(notes: AiNotes | undefined, isOwner: boolean, isAllowed = true) {
  if (!notes || !isAllowed || (notes.status === "failed" && !isOwner))
    return { summary: false, transcript: false };
  return {
    summary: notes.status !== "ready" || Boolean(notes.summary),
    transcript: notes.status === "ready" && (notes.transcript?.length ?? 0) > 0,
  };
}

const sparkle = <Sparkles className="size-4 shrink-0 text-accent" />;

/** The summary, or what the AI is up to. Chapters are listed beside the video instead. */
export function SummaryPanel({
  recording,
  isOwner,
  onChange,
}: {
  recording: Recording;
  isOwner: boolean;
  onChange: (recording: Recording) => void;
}) {
  const [retryError, setRetryError] = useState<string | null>(null);
  const notes = recording.ai;
  if (!notes) return null;

  if (notes.status === "working") {
    return (
      <div aria-busy className="flex gap-2.5 p-5 text-sm text-soft">
        {sparkle}
        <p className="animate-pulse">
          Listening to the video and writing a summary, chapters and a transcript…
        </p>
      </div>
    );
  }
  if (notes.status === "silent") {
    return (
      <div className="flex gap-2.5 p-5 text-sm text-soft">
        {sparkle}
        <p>Nobody spoke in this video, so there are no notes.</p>
      </div>
    );
  }
  if (notes.status === "failed") {
    const retry = async () => {
      setRetryError(null);
      try {
        onChange({ ...recording, ai: await api.startNotes(recording.id) });
      } catch (error) {
        setRetryError(error instanceof Error ? error.message : "That didn't work. Try again.");
      }
    };
    return (
      <div className="p-5 text-sm">
        <p className="text-soft">The notes couldn&apos;t be written this time.</p>
        {isOwner && (
          <Button variant="outline" className="mt-3" onClick={retry}>
            <RotateCcw /> Try again
          </Button>
        )}
        {retryError && (
          <p role="alert" className="mt-2 font-medium">
            {retryError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="p-5">
      {notes.summary && (
        <>
          <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-soft uppercase">
            {sparkle} Summary
          </h3>
          <p className="mt-2 leading-relaxed">{notes.summary}</p>
        </>
      )}
    </div>
  );
}

/** The video's chapters. The one playing is marked, and a click jumps to one. */
export function ChapterList({
  chapters,
  playback,
  clips,
}: {
  chapters: Chapter[];
  playback: Playback;
  clips: Clip[];
}) {
  const { timeMs } = usePlaybackState(playback);
  const current = chapters.findLastIndex((chapter) => chapter.atMs <= timeMs);
  return (
    <section aria-label="Chapters">
      <h3 className="font-semibold">Chapters</h3>
      <ol className="-mx-2 mt-1.5">
        {chapters.map((chapter, index) => (
          <li key={`${chapter.atMs}-${index}`}>
            <button
              type="button"
              onClick={() => playback.seek(chapter.atMs)}
              aria-current={index === current ? "true" : undefined}
              className="group flex w-full items-baseline gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-hover aria-[current=true]:bg-accent/8"
            >
              <span className="w-11 shrink-0 text-sm font-semibold text-accent-strong tabular-nums">
                {formatTime(toWatched(clips, chapter.atMs))}
              </span>
              <span className="text-[0.9375rem] group-aria-[current=true]:font-semibold">
                {chapter.title}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Every line with its time. The one being spoken is marked, and a click jumps to it. */
export function TranscriptPanel({
  notes,
  playback,
  clips,
}: {
  notes: AiNotes;
  playback: Playback;
  clips: Clip[];
}) {
  const { timeMs } = usePlaybackState(playback);
  const transcript = notes.transcript ?? [];
  const currentLine = transcript.findLastIndex((line) => line.startMs <= timeMs);
  return (
    <ol className="p-3">
      {transcript.map((line, index) => (
        <li key={`${line.startMs}-${index}`}>
          <button
            type="button"
            onClick={() => playback.seek(line.startMs)}
            aria-current={index === currentLine ? "true" : undefined}
            className="flex w-full gap-3 rounded-xl px-2 py-2 text-left text-[0.9375rem] leading-relaxed hover:bg-hover aria-[current=true]:bg-accent/10"
          >
            <span className="w-11 shrink-0 pt-px text-sm text-soft tabular-nums">
              {formatTime(toWatched(clips, line.startMs))}
            </span>
            <span>{line.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

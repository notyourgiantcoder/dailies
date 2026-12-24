"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/format";
import type { Clip, Edit } from "@/lib/edit";
import type { Reaction } from "@/lib/reactions";
import type { Chapter, Comment, Recording } from "@/lib/recording";
import { clamp, toSource, totalLength, toWatched } from "@/lib/timeline";
import type { Playback } from "./playback";
import { SeekPreview } from "./seek-preview";
import { usePlaybackState } from "./use-playback";

/** Each new step means fetching a picture, so tiny movements share one. */
const PREVIEW_STEPS = 120;

/** Reactions this close together share one spot on the bar, as a percentage of its length. */
const REACTION_SPOT = 2.5;

/** The viewer's progress bar. Marks where people have commented and reacted. */
export function Scrubber({
  recording,
  edit,
  playback,
  clips,
  comments,
  reactions = [],
  chapters = [],
}: {
  recording: Recording;
  edit: Edit;
  playback: Playback;
  clips: Clip[];
  comments: Comment[];
  reactions?: Reaction[];
  chapters?: Chapter[];
}) {
  const fill = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<{ x: number; watchedMs: number; isShown: boolean }>();
  const { timeMs } = usePlaybackState(playback);
  const length = Math.max(1, totalLength(clips));
  const watchedMs = toWatched(clips, timeMs);
  // The most used emoji at each spot stands for the rest there.
  const reactionSpots = useMemo(() => {
    const spots = new Map<number, Map<string, number>>();
    for (const { emoji, atMs } of reactions) {
      const spot = Math.round(((toWatched(clips, atMs) / length) * 100) / REACTION_SPOT);
      const counts = spots.get(spot) ?? new Map<string, number>();
      counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
      spots.set(spot, counts);
    }
    return [...spots].map(([spot, counts]) => ({
      left: Math.min(100, spot * REACTION_SPOT),
      emoji: [...counts].sort((a, b) => b[1] - a[1])[0][0],
      count: [...counts.values()].reduce((sum, count) => sum + count, 0),
    }));
  }, [reactions, clips, length]);

  useEffect(
    () =>
      playback.onFrame((ms) => {
        if (fill.current) fill.current.style.width = `${(toWatched(clips, ms) / length) * 100}%`;
      }),
    [playback, clips, length],
  );

  const placeOf = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const x = clamp(event.clientX - left, 0, width);
    return { x, share: x / width };
  };
  const seekTo = (event: PointerEvent<HTMLDivElement>) =>
    playback.seek(toSource(clips, placeOf(event).share * length));

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 1) seekTo(event);
    // A finger would cover the preview.
    if (event.pointerType !== "mouse") return;
    const { x, share } = placeOf(event);
    const watchedMs = (Math.round(share * PREVIEW_STEPS) / PREVIEW_STEPS) * length;
    setPreview({ x, watchedMs, isShown: true });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1000, ArrowRight: 1000 }[event.key];
    if (!step) return;
    event.preventDefault();
    playback.skip(step);
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(length / 1000)}
      aria-valuenow={Math.round(watchedMs / 1000)}
      aria-valuetext={formatTime(watchedMs)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        seekTo(event);
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setPreview((last) => last && { ...last, isShown: false })}
      className="group relative flex h-7 touch-none items-center rounded-full"
    >
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-line transition-[height] group-hover:h-2.5">
        <div ref={fill} className="h-full rounded-full bg-accent" />
        {/* Each chapter after the first starts with a small gap in the bar. */}
        {chapters.slice(1).map((chapter) => (
          <span
            key={chapter.atMs}
            style={{ left: `${(toWatched(clips, chapter.atMs) / length) * 100}%` }}
            className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-[#0f1013]"
          />
        ))}
      </div>
      {comments.map((comment) => (
        <span
          key={comment.id}
          style={{ left: `${(toWatched(clips, comment.atMs) / length) * 100}%` }}
          className="pointer-events-none absolute size-3 -translate-x-1/2 rounded-full border-2 border-accent bg-panel"
        />
      ))}
      {reactionSpots.map(({ left, emoji, count }) => (
        <span
          key={left}
          title={`${count} ${count === 1 ? "reaction" : "reactions"}`}
          style={{ left: `${left}%` }}
          className="pointer-events-none absolute -top-3 -translate-x-1/2 text-[13px] leading-none drop-shadow"
        >
          {emoji}
        </span>
      ))}
      {preview && (
        // Stays mounted once used, so its video is ready the next time.
        <div
          aria-hidden
          className={`absolute inset-0 transition-opacity duration-150 ${preview.isShown ? "" : "opacity-0"}`}
        >
          <SeekPreview
            recording={recording}
            edit={edit}
            clips={clips}
            watchedMs={preview.watchedMs}
            x={preview.x}
            chapter={
              chapters.findLast((chapter) => toWatched(clips, chapter.atMs) <= preview.watchedMs)
                ?.title
            }
          />
        </div>
      )}
    </div>
  );
}

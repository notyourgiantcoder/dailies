"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from "react";
import { formatTime } from "@/lib/format";
import type { Clip } from "@/lib/edit";
import type { Comment } from "@/lib/recording";
import { clamp, toSource, totalLength, toWatched } from "@/lib/timeline";
import type { Playback } from "./playback";
import { usePlaybackState } from "./use-playback";

/** The viewer's progress bar. Marks where people have commented. */
export function Scrubber({
  playback,
  clips,
  comments,
}: {
  playback: Playback;
  clips: Clip[];
  comments: Comment[];
}) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const { timeMs } = usePlaybackState(playback);
  const length = Math.max(1, totalLength(clips));
  const watchedMs = toWatched(clips, timeMs);

  useEffect(
    () =>
      playback.onFrame((ms) => {
        if (fill.current) fill.current.style.width = `${(toWatched(clips, ms) / length) * 100}%`;
      }),
    [playback, clips, length],
  );

  const seekTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = bar.current?.getBoundingClientRect();
    if (!box) return;
    const watched = clamp((event.clientX - box.left) / box.width, 0, 1) * length;
    playback.seek(toSource(clips, watched));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1000, ArrowRight: 1000 }[event.key];
    if (!step) return;
    event.preventDefault();
    playback.skip(step);
  };

  return (
    <div
      ref={bar}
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
      onPointerMove={(event) => event.buttons === 1 && seekTo(event)}
      className="group relative flex h-7 touch-none items-center rounded-full"
    >
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-line transition-[height] group-hover:h-2.5">
        <div ref={fill} className="h-full rounded-full bg-accent" />
      </div>
      {comments.map((comment) => (
        <span
          key={comment.id}
          style={{ left: `${(toWatched(clips, comment.atMs) / length) * 100}%` }}
          className="pointer-events-none absolute size-3 -translate-x-1/2 rounded-full border-2 border-accent bg-panel"
        />
      ))}
    </div>
  );
}

"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from "react";
import { formatTime } from "@/lib/format";
import type { Comment } from "@/lib/recording";
import { clamp, type Range } from "@/lib/timeline";
import type { Playback } from "./playback";
import { usePlaybackState } from "./use-playback";

/** The viewer's progress bar. Marks where people have commented. */
export function Scrubber({
  playback,
  range,
  comments,
}: {
  playback: Playback;
  range: Range;
  comments: Comment[];
}) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const { timeMs } = usePlaybackState(playback);
  const { startMs, endMs } = range;
  const length = Math.max(1, endMs - startMs);
  const toPercent = (ms: number) => ((ms - startMs) / length) * 100;

  useEffect(
    () =>
      playback.onFrame((ms) => {
        if (fill.current) fill.current.style.width = `${((ms - startMs) / length) * 100}%`;
      }),
    [playback, startMs, length],
  );

  const seekTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = bar.current?.getBoundingClientRect();
    if (!box) return;
    playback.seek(startMs + clamp((event.clientX - box.left) / box.width, 0, 1) * length);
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
      aria-valuenow={Math.round((timeMs - startMs) / 1000)}
      aria-valuetext={formatTime(timeMs - startMs)}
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
          style={{ left: `${toPercent(comment.atMs)}%` }}
          className="pointer-events-none absolute size-3 -translate-x-1/2 rounded-full border-2 border-accent bg-panel"
        />
      ))}
    </div>
  );
}

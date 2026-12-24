"use client";

import { useEffect, useState } from "react";
import type { Clip, Edit } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { Recording } from "@/lib/recording";
import { toSource } from "@/lib/timeline";
import type { Ratio } from "@/render/scene";
import { Playback } from "./playback";
import { shapeOf, Stage } from "./stage";

const MAX_WIDTH = 184;
const MAX_HEIGHT = 160;
const SILENT = { volume: 0, isMuted: true };

/**
 * A small player that never plays: it jumps to the moment under the pointer.
 * It draws with the same edits, so it can't show something that was blurred.
 */
export function SeekPreview({
  recording,
  edit,
  clips,
  watchedMs,
  x,
  chapter,
}: {
  recording: Recording;
  edit: Edit;
  clips: Clip[];
  watchedMs: number;
  /** Pixels from the start of the bar. */
  x: number;
  /** The chapter at that moment. */
  chapter?: string;
}) {
  const [ratio, setRatio] = useState<Ratio>({});
  const [playback] = useState(() => new Playback(clips, recording.cameraOffsetMs));
  useEffect(() => playback.setSound(SILENT), [playback]);
  useEffect(() => playback.setClips(clips), [playback, clips]);
  useEffect(() => playback.seek(toSource(clips, watchedMs)), [playback, clips, watchedMs]);

  const shape = shapeOf(edit, ratio);
  const width = Math.min(MAX_WIDTH, MAX_HEIGHT * shape);
  return (
    <div
      style={{
        width,
        left: `clamp(${width / 2}px, ${x}px, calc(100% - ${width / 2}px))`,
      }}
      className="pointer-events-none absolute bottom-full -translate-x-1/2 overflow-hidden rounded-xl bg-panel p-1 shadow-[0_12px_36px_rgb(17_13_28/0.35)]"
    >
      <div style={{ aspectRatio: shape }} className="relative overflow-hidden rounded-lg">
        <Stage recording={recording} edit={edit} playback={playback} onRatio={setRatio} />
      </div>
      <p className="truncate px-1 py-0.5 text-center text-xs font-semibold tabular-nums">
        {chapter && <span className="text-ink">{chapter} · </span>}
        <span className={chapter ? "text-soft" : ""}>{formatTime(watchedMs)}</span>
      </p>
    </div>
  );
}

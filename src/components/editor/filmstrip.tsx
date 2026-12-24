"use client";

import { useEffect, useRef } from "react";
import { useSize } from "@/components/player/use-size";
import type { Recording } from "@/lib/recording";
import { videoFile } from "@/lib/video-file";
import { newCanvas } from "@/render/blur";
import { openFrames } from "@/render/frames";

const FRAMES = 16;
const FRAME_HEIGHT = 96;
const MAX_WIDTH = 8192;

/** Small pictures from the whole recording, side by side, behind its clips. */
export function Filmstrip({ recording }: { recording: Recording }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<OffscreenCanvas[]>([]);
  const size = useSize(root);
  const { id, durationMs } = recording;
  const kind = recording.tracks.screen ? "screen" : "camera";

  useEffect(() => {
    let source: ReturnType<typeof openFrames> | null = null;
    let isGone = false;
    const collect = async () => {
      frames.current = [];
      const file = await videoFile(id, kind);
      if (isGone) return;
      source = openFrames(file);
      for (let i = 0; i < FRAMES; i++) {
        const { image, width, height } = await source.at(((i + 0.5) / FRAMES) * durationMs);
        const small = { width: (FRAME_HEIGHT * width) / height, height: FRAME_HEIGHT };
        const frame = newCanvas(small);
        frame.ctx.drawImage(image, 0, 0, small.width, small.height);
        frames.current.push(frame.canvas);
        paint(canvas.current, frames.current);
      }
    };
    // Without pictures the clips are plain, which still works.
    collect().catch(() => undefined);
    return () => {
      isGone = true;
      source?.close();
    };
  }, [id, kind, durationMs]);

  // Changing a canvas's size clears it.
  useEffect(() => paint(canvas.current, frames.current), [size]);

  const density = size ? Math.min(devicePixelRatio, MAX_WIDTH / size.width) : 1;
  return (
    <div ref={root} className="absolute inset-0 overflow-hidden rounded-lg bg-accent/15">
      {size && (
        <canvas
          ref={canvas}
          width={Math.round(size.width * density)}
          height={Math.round(size.height * density)}
          className="size-full"
        />
      )}
    </div>
  );
}

/** Fills the strip with whole frames, each the nearest one we have to its place in time. */
function paint(canvas: HTMLCanvasElement | null, frames: OffscreenCanvas[]) {
  const ctx = canvas?.getContext("2d");
  if (!ctx || frames.length === 0) return;
  const { width, height } = ctx.canvas;
  const tile = (height * frames[0].width) / frames[0].height;
  ctx.clearRect(0, 0, width, height);
  for (let x = 0; x < width; x += tile) {
    const index = Math.floor(((x + tile / 2) / width) * FRAMES);
    const frame = frames[index];
    if (frame) ctx.drawImage(frame, x, 0, tile, height);
  }
}

"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import { nanoid } from "nanoid";
import type { Playback } from "@/components/player/playback";
import { startDrag } from "@/components/ui/start-drag";
import { formatTime } from "@/lib/format";
import type { Edit, Zoom } from "@/lib/recording";
import { adjustZoom, clamp, gapAround, MIN_ZOOM_MS, moveTrim, playableRange } from "@/lib/timeline";
import type { ChangeEdit } from "./use-editor";

const NEW_ZOOM_MS = 3000;
const NUDGE_MS = 100;

type Props = {
  edit: Edit;
  change: ChangeEdit;
  durationMs: number;
  playback: Playback;
  selectedZoomId: string | null;
  onSelectZoom: (id: string | null) => void;
};

/** Trim on the top row, zooms on the bottom row, one playhead through both. */
export function StudioTimeline(props: Props) {
  const { edit, change, durationMs, playback, selectedZoomId, onSelectZoom } = props;
  const rail = useRef<HTMLDivElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const range = playableRange(edit.trim, durationMs);
  const percent = (ms: number) => `${(ms / durationMs) * 100}%`;

  useEffect(
    () =>
      playback.onFrame((ms) => {
        if (playhead.current) playhead.current.style.left = `${(ms / durationMs) * 100}%`;
      }),
    [playback, durationMs],
  );

  const pixelsToMs = (pixels: number) =>
    (pixels / (rail.current?.getBoundingClientRect().width || 1)) * durationMs;
  const timeAt = (event: PointerEvent) =>
    clamp(
      pixelsToMs(event.clientX - (rail.current?.getBoundingClientRect().left ?? 0)),
      0,
      durationMs,
    );

  const setTrim = (edge: "start" | "end", ms: number) => {
    change((current) => ({
      ...current,
      trim: moveTrim(playableRange(current.trim, durationMs), edge, ms, durationMs),
    }));
  };

  const addZoom = (atMs: number) => {
    const gap = gapAround(edit.zooms, atMs, durationMs);
    const length = Math.min(NEW_ZOOM_MS, gap.endMs - gap.startMs);
    if (length < MIN_ZOOM_MS) return;
    const startMs = clamp(atMs - length / 2, gap.startMs, gap.endMs - length);
    const zoom: Zoom = {
      id: nanoid(8),
      startMs,
      endMs: startMs + length,
      x: 0.5,
      y: 0.5,
      scale: 1.8,
    };
    change((current) => ({ ...current, zooms: [...current.zooms, zoom] }));
    onSelectZoom(zoom.id);
    playback.seek(startMs + length / 2);
  };

  const dragZoom = (
    event: PointerEvent<HTMLElement>,
    zoom: Zoom,
    part: "start" | "end" | "body",
  ) => {
    onSelectZoom(zoom.id);
    const before = edit.zooms;
    startDrag(event, {
      onMove: (dx) => {
        const zooms = adjustZoom(before, zoom.id, part, pixelsToMs(dx), durationMs);
        change((current) => ({ ...current, zooms }));
      },
    });
  };

  const trimHandle = (edge: "start" | "end") => {
    const value = edge === "start" ? range.startMs : range.endMs;
    return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={edge === "start" ? "Trim start" : "Trim end"}
        aria-valuemin={0}
        aria-valuemax={durationMs}
        aria-valuenow={Math.round(value)}
        aria-valuetext={formatTime(value)}
        style={{ left: percent(value) }}
        onKeyDown={(event) => {
          const step = { ArrowLeft: -NUDGE_MS, ArrowRight: NUDGE_MS }[event.key];
          if (step) setTrim(edge, value + step);
        }}
        onPointerDown={(event) =>
          startDrag(event, {
            onMove: (dx) => {
              const ms = value + pixelsToMs(dx);
              setTrim(edge, ms);
              playback.seek(ms);
            },
          })
        }
        className={`absolute inset-y-0 z-10 flex w-4 cursor-ew-resize touch-none items-center justify-center bg-accent ${
          edge === "start" ? "rounded-l-lg" : "-translate-x-full rounded-r-lg"
        }`}
      >
        <span className="h-4 w-0.5 rounded-full bg-on-accent" />
      </div>
    );
  };

  return (
    <div ref={rail} className="relative mt-2 select-none space-y-1.5 pb-1">
      <div
        className="relative h-11 touch-none overflow-hidden rounded-lg bg-hover"
        onPointerDown={(event) => {
          playback.seek(timeAt(event));
          startDrag(event, {
            onMove: (dx) => playback.seek(timeAt(event) + pixelsToMs(dx)),
          });
        }}
      >
        <div
          style={{ left: percent(range.startMs), width: percent(range.endMs - range.startMs) }}
          className="absolute inset-y-0 rounded-lg border-y-[3px] border-accent bg-panel/70"
        />
        {trimHandle("start")}
        {trimHandle("end")}
      </div>

      <div
        className="group relative h-9 cursor-copy rounded-lg bg-hover"
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const box = event.currentTarget.getBoundingClientRect();
          addZoom(((event.clientX - box.left) / box.width) * durationMs);
        }}
      >
        {edit.zooms.length === 0 && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium">
            Click here to zoom in at that moment
          </span>
        )}
        {edit.zooms.map((zoom) => (
          <div
            key={zoom.id}
            role="button"
            tabIndex={0}
            aria-pressed={zoom.id === selectedZoomId}
            aria-label={`Zoom at ${formatTime(zoom.startMs)}`}
            style={{ left: percent(zoom.startMs), width: percent(zoom.endMs - zoom.startMs) }}
            onPointerDown={(event) => dragZoom(event, zoom, "body")}
            onKeyDown={(event) => event.key === "Enter" && onSelectZoom(zoom.id)}
            className="absolute inset-y-0 flex cursor-grab touch-none items-center justify-center rounded-lg border-2 border-accent bg-panel text-sm font-semibold tabular-nums aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            <span
              onPointerDown={(event) => dragZoom(event, zoom, "start")}
              className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize"
            />
            {zoom.scale.toFixed(1)}×
            <span
              onPointerDown={(event) => dragZoom(event, zoom, "end")}
              className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize"
            />
          </div>
        ))}
      </div>

      <div
        ref={playhead}
        className="pointer-events-none absolute -inset-y-1 z-20 !mt-0 w-0.5 -translate-x-1/2 rounded-full bg-live"
      />
    </div>
  );
}

import type { Edit, Zoom } from "./recording";

/** Pure time and zoom maths, shared by the player and Studio. */

export const MIN_ZOOM_MS = 1000;
export const MIN_TRIMMED_MS = 1000;
const ZOOM_RAMP_MS = 700;

export type Range = { startMs: number; endMs: number };
export type ZoomFrame = { scale: number; x: number; y: number };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** The part of the video that plays, kept inside the video's real length. */
export function playableRange(trim: Edit["trim"], durationMs: number): Range {
  const endMs = clamp(trim.endMs ?? durationMs, 0, durationMs);
  return { startMs: clamp(trim.startMs, 0, endMs), endMs };
}

/** Moves one trim handle without letting it cross the other. */
export function moveTrim(
  range: Range,
  edge: "start" | "end",
  ms: number,
  durationMs: number,
): Range {
  const gap = Math.min(MIN_TRIMMED_MS, durationMs);
  return edge === "start"
    ? { ...range, startMs: clamp(ms, 0, range.endMs - gap) }
    : { ...range, endMs: clamp(ms, range.startMs + gap, durationMs) };
}

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** How far the video is zoomed at a moment, easing in and out of each zoom. */
export function zoomAt(zooms: Zoom[], ms: number): ZoomFrame {
  const zoom = zooms.find((z) => ms >= z.startMs && ms < z.endMs);
  if (!zoom) return { scale: 1, x: 0.5, y: 0.5 };

  const ramp = Math.min(ZOOM_RAMP_MS, (zoom.endMs - zoom.startMs) / 2);
  const distanceFromEdge = Math.min(ms - zoom.startMs, zoom.endMs - ms);
  const progress = ease(clamp(distanceFromEdge / ramp, 0, 1));
  return { scale: 1 + (zoom.scale - 1) * progress, x: zoom.x, y: zoom.y };
}

/** Centres the focal point, stopping where the video's edge would show. */
export function zoomTransform({ scale, x, y }: ZoomFrame) {
  const shift = (focus: number) => clamp(0.5 - focus * scale, 1 - scale, 0) * 100;
  return `translate(${shift(x).toFixed(3)}%, ${shift(y).toFixed(3)}%) scale(${scale.toFixed(4)})`;
}

/** The empty stretch of timeline around a moment, ignoring one zoom if asked. */
export function gapAround(zooms: Zoom[], ms: number, durationMs: number, ignoreId?: string): Range {
  let startMs = 0;
  let endMs = durationMs;
  for (const zoom of zooms) {
    if (zoom.id === ignoreId) continue;
    if (zoom.endMs <= ms) startMs = Math.max(startMs, zoom.endMs);
    else if (zoom.startMs >= ms) endMs = Math.min(endMs, zoom.startMs);
    else return { startMs: ms, endMs: ms };
  }
  return { startMs, endMs };
}

/** Moves or resizes a zoom while keeping it clear of its neighbours. */
export function adjustZoom(
  zooms: Zoom[],
  id: string,
  part: "start" | "end" | "body",
  deltaMs: number,
  durationMs: number,
): Zoom[] {
  const zoom = zooms.find((z) => z.id === id);
  if (!zoom) return zooms;

  const gap = gapAround(zooms, (zoom.startMs + zoom.endMs) / 2, durationMs, id);
  const length = zoom.endMs - zoom.startMs;
  let { startMs, endMs } = zoom;
  if (part === "body") {
    startMs = clamp(startMs + deltaMs, gap.startMs, gap.endMs - length);
    endMs = startMs + length;
  } else if (part === "start") {
    startMs = clamp(startMs + deltaMs, gap.startMs, endMs - MIN_ZOOM_MS);
  } else {
    endMs = clamp(endMs + deltaMs, startMs + MIN_ZOOM_MS, gap.endMs);
  }
  return zooms.map((z) => (z.id === id ? { ...z, startMs, endMs } : z));
}

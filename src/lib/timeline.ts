import type { Clip, Edit, Layout, Scene, Span, Zoom, ZoomPath } from "./edit";

/**
 * Pure time maths, shared by the player, the editor and exports.
 *
 * "Source" time is a moment in the original recording. "Watched" time is where
 * that moment lands once cuts and speed changes are applied. Everything is
 * saved in source time.
 */

export const MIN_SPAN_MS = 500;
const ZOOM_RAMP_MS = 700;
const SCENE_RAMP_MS = 500;
const EFFECTS_RAMP_MS = 350;

export type Range = { startMs: number; endMs: number };
export type ZoomFrame = { scale: number; x: number; y: number };
export const NO_ZOOM: ZoomFrame = { scale: 1, x: 0.5, y: 0.5 };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Starts and lands gently. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/* Clips */

/** The kept parts, inside the video's real length. Never empty. */
export function clipsOf(clips: Clip[], durationMs: number): Clip[] {
  const kept = clips
    .map((clip) => ({ ...clip, endMs: Math.min(clip.endMs, durationMs) }))
    .filter((clip) => clip.endMs > clip.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  return kept.length > 0 ? kept : [{ id: "all", startMs: 0, endMs: durationMs, speed: 1 }];
}

const watchedLength = (clip: Clip) => (clip.endMs - clip.startMs) / clip.speed;
export const totalLength = (clips: Clip[]) =>
  clips.reduce((sum, clip) => sum + watchedLength(clip), 0);

/** Where a source moment lands when watching. Moments that were cut land on the cut. */
export function toWatched(clips: Clip[], sourceMs: number) {
  let watched = 0;
  for (const clip of clips) {
    if (sourceMs <= clip.startMs) break;
    if (sourceMs < clip.endMs) return watched + (sourceMs - clip.startMs) / clip.speed;
    watched += watchedLength(clip);
  }
  return watched;
}

export function toSource(clips: Clip[], watchedMs: number) {
  let left = Math.max(0, watchedMs);
  for (const clip of clips) {
    const length = watchedLength(clip);
    if (left < length) return clip.startMs + left * clip.speed;
    left -= length;
  }
  return clips[clips.length - 1].endMs;
}

/** The clip playing at a source moment, or the next one if that moment was cut. */
export const clipFrom = (clips: Clip[], sourceMs: number) =>
  clips.find((clip) => sourceMs < clip.endMs);

/** The closest moment that wasn't cut. */
export function nearestKept(clips: Clip[], sourceMs: number) {
  const inside = clips.map((clip) => clamp(sourceMs, clip.startMs, clip.endMs));
  return inside.reduce((best, ms) =>
    Math.abs(ms - sourceMs) < Math.abs(best - sourceMs) ? ms : best,
  );
}

export function splitClip(clips: Clip[], sourceMs: number, newId: string): Clip[] {
  return clips.flatMap((clip) => {
    const isInside = sourceMs - clip.startMs >= MIN_SPAN_MS && clip.endMs - sourceMs >= MIN_SPAN_MS;
    if (!isInside) return [clip];
    return [
      { ...clip, endMs: sourceMs },
      { ...clip, id: newId, startMs: sourceMs },
    ];
  });
}

/** Pieces shorter than this are dropped when cutting, rather than left as a flicker. */
const MIN_PIECE_MS = 80;

/**
 * Cuts stretches of the original video out of the kept clips. Clips that are cut in the middle
 * become two, both keeping their speed. Never removes everything.
 */
export function removeRanges(clips: Clip[], ranges: Range[], makeId: () => string): Clip[] {
  const sorted = [...ranges]
    .filter((range) => range.endMs > range.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  const next = clips.flatMap((clip) => {
    let pieces: Clip[] = [clip];
    for (const range of sorted) {
      pieces = pieces.flatMap((piece) => {
        if (range.endMs <= piece.startMs || range.startMs >= piece.endMs) return [piece];
        const before = { ...piece, endMs: range.startMs };
        const after = { ...piece, id: makeId(), startMs: range.endMs };
        return [before, after].filter((part) => part.endMs - part.startMs >= MIN_PIECE_MS);
      });
    }
    // The first piece keeps the clip's id, so a selection on it survives.
    return pieces.map((piece, index) => (index === 0 ? { ...piece, id: clip.id } : piece));
  });
  return next.length > 0 ? next : clips;
}

/** Brings a cut stretch back, at normal speed, between the clips around it. */
export function restoreRange(clips: Clip[], range: Range, makeId: () => string): Clip[] {
  const missing = clips.reduce<Range[]>(
    (left, clip) =>
      left.flatMap((part) =>
        clip.endMs <= part.startMs || clip.startMs >= part.endMs
          ? [part]
          : [
              { startMs: part.startMs, endMs: clip.startMs },
              { startMs: clip.endMs, endMs: part.endMs },
            ].filter((piece) => piece.endMs - piece.startMs >= 1),
      ),
    [range],
  );
  const added = missing.map((part) => ({ id: makeId(), ...part, speed: 1 }));
  return [...clips, ...added].sort((a, b) => a.startMs - b.startMs);
}

/** How much of a stretch is still in the video, from 0 to 1. */
export function keptShare(clips: Clip[], range: Range) {
  const length = range.endMs - range.startMs;
  if (length <= 0) return clips.some((clip) => covers(clip, range.startMs)) ? 1 : 0;
  const kept = clips.reduce(
    (sum, clip) =>
      sum + Math.max(0, Math.min(clip.endMs, range.endMs) - Math.max(clip.startMs, range.startMs)),
    0,
  );
  return kept / length;
}

/* Spans: zooms, scenes, marks and clips all sit on the timeline the same way. */

/** The empty stretch around a moment. Empty itself when the moment is taken. */
export function gapAround(spans: Span[], ms: number, durationMs: number, ignoreId?: string): Range {
  let startMs = 0;
  let endMs = durationMs;
  for (const span of spans) {
    if (span.id === ignoreId) continue;
    if (span.endMs <= ms) startMs = Math.max(startMs, span.endMs);
    else if (span.startMs >= ms) endMs = Math.min(endMs, span.startMs);
    else return { startMs: ms, endMs: ms };
  }
  return { startMs, endMs };
}

/** Room for a new span centred on a moment, or null if it won't fit. */
export function placeSpan(spans: Span[], atMs: number, lengthMs: number, durationMs: number) {
  const gap = gapAround(spans, atMs, durationMs);
  const length = Math.min(lengthMs, gap.endMs - gap.startMs);
  if (length < Math.min(MIN_SPAN_MS, durationMs)) return null;
  const startMs = clamp(atMs - length / 2, gap.startMs, gap.endMs - length);
  return { startMs, endMs: startMs + length };
}

/** The parts that clips leave out. */
export function gapsBetween(clips: Clip[], durationMs: number): Range[] {
  const starts = [0, ...clips.map(({ endMs }) => endMs)];
  const ends = [...clips.map(({ startMs }) => startMs), durationMs];
  return starts
    .map((startMs, index) => ({ startMs, endMs: ends[index] }))
    .filter(({ startMs, endMs }) => endMs > startMs);
}

export type SpanPart = "start" | "end" | "body";

/** Moves or resizes one span inside the space it has. */
export function adjustSpan<T extends Span>(
  span: T,
  part: SpanPart,
  deltaMs: number,
  room: Range,
): T {
  const length = span.endMs - span.startMs;
  const shortest = Math.min(MIN_SPAN_MS, length);
  let { startMs, endMs } = span;
  if (part === "body") {
    startMs = clamp(startMs + deltaMs, room.startMs, room.endMs - length);
    endMs = startMs + length;
  } else if (part === "start") {
    startMs = clamp(startMs + deltaMs, room.startMs, endMs - shortest);
  } else {
    endMs = clamp(endMs + deltaMs, startMs + shortest, room.endMs);
  }
  return { ...span, startMs, endMs };
}

/** Stacks overlapping spans into as few rows as possible. */
export function stackSpans<T extends Span>(spans: T[]): T[][] {
  const rows: T[][] = [];
  for (const span of [...spans].sort((a, b) => a.startMs - b.startMs)) {
    const row = rows.find((candidate) => candidate[candidate.length - 1].endMs <= span.startMs);
    if (row) row.push(span);
    else rows.push([span]);
  }
  return rows;
}

/* What the picture is doing at a moment */

/** 0 at the edges of a span and 1 in the middle, easing between. */
function strengthAt(span: Span, ms: number, rampMs: number) {
  const ramp = Math.min(rampMs, (span.endMs - span.startMs) / 2);
  return ease(clamp(Math.min(ms - span.startMs, span.endMs - ms) / ramp, 0, 1));
}

const covers = (span: Span, ms: number) => ms >= span.startMs && ms < span.endMs;

/** Where a path is at a moment, on a smooth curve through its points. Holds still past its ends. */
export function pathAt(path: ZoomPath, ms: number) {
  const next = path.findIndex(([t]) => t > ms);
  const [first, last] = [path[0], path[path.length - 1]];
  if (next <= 0) {
    const [, x, y] = next === 0 ? first : last;
    return { x, y };
  }
  const [from, to] = [path[next - 1], path[next]];
  const [before, after] = [path[next - 2] ?? from, path[next + 1] ?? to];
  const t = (ms - from[0]) / (to[0] - from[0]);
  const along = (axis: 1 | 2) => {
    const [a, b, c, d] = [before[axis], from[axis], to[axis], after[axis]];
    const bend = (3 * (b - c) + d - a) * t + 2 * a - 5 * b + 4 * c - d;
    return clamp(b + 0.5 * t * (c - a + t * bend), 0, 1);
  };
  return { x: along(1), y: along(2) };
}

/** The point a zoom looks at. */
export const zoomCentre = (zoom: Zoom, ms: number) =>
  zoom.path?.length ? pathAt(zoom.path, ms) : { x: zoom.x, y: zoom.y };

export function zoomAt(zooms: Zoom[], ms: number): ZoomFrame {
  const zoom = zooms.find((span) => covers(span, ms));
  if (!zoom) return NO_ZOOM;
  const scale = 1 + (zoom.scale - 1) * strengthAt(zoom, ms, ZOOM_RAMP_MS);
  return { scale, ...zoomCentre(zoom, ms) };
}

type Change<V> = { from: V; to: V; progress: number };

/** What is showing when parts of a video differ from the rest, and how far along the change is. */
function changeAt<S extends Span, V>(
  parts: S[],
  valueOf: (part: S) => V,
  usual: V,
  ms: number,
  rampMs: number,
): Change<V> {
  const part = parts.find((span) => covers(span, ms));
  if (part) {
    const before = parts.find((other) => Math.abs(other.endMs - part.startMs) < 1);
    const ramp = Math.min(rampMs, part.endMs - part.startMs);
    // Nothing comes before the first frame, so there is nothing to change from.
    const progress = part.startMs === 0 ? 1 : ease(clamp((ms - part.startMs) / ramp, 0, 1));
    return { from: before ? valueOf(before) : usual, to: valueOf(part), progress };
  }
  const last = parts.find((span) => ms >= span.endMs && ms < span.endMs + rampMs);
  if (last) return { from: valueOf(last), to: usual, progress: ease((ms - last.endMs) / rampMs) };
  return { from: usual, to: usual, progress: 1 };
}

/** Which layout is showing. */
export const layoutAt = (scenes: Scene[], usual: Layout, ms: number) =>
  changeAt(scenes, ({ layout }) => layout, usual, ms, SCENE_RAMP_MS);

/** Which camera effects are showing. Without a moment, the ones the whole video has. */
export const effectsAt = (
  { camera, effectParts }: Pick<Edit, "camera" | "effectParts">,
  ms: number | null,
) =>
  changeAt(
    ms === null ? [] : effectParts,
    (part) => part.effects,
    camera.effects,
    ms ?? 0,
    EFFECTS_RAMP_MS,
  );

/** Fades a mark in and out, except at the very start, where there's nothing to fade from. */
export function opacityAt(span: Span, ms: number, fadeMs = 200) {
  if (!covers(span, ms)) return 0;
  return span.startMs === 0 && ms < fadeMs ? 1 : strengthAt(span, ms, fadeMs);
}

export const isShowing = covers;

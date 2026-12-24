import { type Crop, type Edit, MAX_PATH_POINTS, type Zoom, type ZoomPath } from "./edit";
import type { CursorTrack } from "./recording";
import { clamp, type Range } from "./timeline";

/**
 * Zooms from where the pointer went while recording. People move the pointer to something, then
 * stop on it while they click or talk about it: those rests decide when to zoom in. While it's
 * zoomed in, the picture glides after the pointer.
 */

/** How far the pointer may wander and still count as resting, as a share of the picture. */
const STILL = 0.035;
/** A rest shorter than this is the pointer passing through. */
const SHORTEST_REST_MS = 650;
/** A rest this close to the last one, in place, is the same thing and gets no new zoom. */
const SAME_PLACE = 0.09;
const LEAD_MS = 450;
const HOLD_MS = 900;
const SHORTEST_ZOOM_MS = 2000;
/** A pointer left alone for ages is someone talking, not pointing. */
const LONGEST_ZOOM_MS = 6000;
/** Lets the picture settle between zooms rather than bouncing straight into the next. */
const GAP_MS = 400;
/** Rests closer together than this share one zoom, which glides between them. */
const JOIN_MS = 1000;
/** Then it zooms out, so people see the whole picture now and again. */
const LONGEST_JOINED_MS = 20_000;
export const AUTO_ZOOM_SCALE = 1.8;
const MOST = 100;

type Point = { t: number; x: number; y: number };
type Rest = { startMs: number; endMs: number; x: number; y: number };

/** Turns display fractions into picture fractions, dropping points outside the picture. */
function inPicture(cursor: CursorTrack, crop: Crop): Point[] {
  const points: Point[] = [];
  for (const [t, x, y] of cursor) {
    const px = (x - crop.x) / crop.width;
    const py = (y - crop.y) / crop.height;
    if (px >= 0 && px <= 1 && py >= 0 && py <= 1) points.push({ t, x: px, y: py });
    // A gap in the track ends any rest, so off-picture time is never zoomed into.
    else points.push({ t, x: Number.NaN, y: Number.NaN });
  }
  return points.sort((a, b) => a.t - b.t);
}

/** Stretches where the pointer stayed within a small circle. */
export function findRests(points: Point[]): Rest[] {
  const rests: Rest[] = [];
  let start = 0;
  const close = (from: number, to: number) => {
    const group = points.slice(from, to).filter((point) => !Number.isNaN(point.x));
    if (group.length < 2) return;
    const startMs = group[0].t;
    const endMs = group[group.length - 1].t;
    if (endMs - startMs < SHORTEST_REST_MS) return;
    const x = group.reduce((sum, point) => sum + point.x, 0) / group.length;
    const y = group.reduce((sum, point) => sum + point.y, 0) / group.length;
    rests.push({ startMs, endMs, x, y });
  };
  for (let i = 1; i <= points.length; i++) {
    const point = points[i];
    const anchor = points[start];
    const stays =
      point &&
      !Number.isNaN(point.x) &&
      !Number.isNaN(anchor.x) &&
      Math.hypot(point.x - anchor.x, point.y - anchor.y) <= STILL;
    if (stays) continue;
    close(start, i);
    start = i;
  }
  return rests;
}

/* Following */

const STEP_MS = 50;
const SAMPLE_MS = 250;
/** Looks a little ahead, so the picture arrives with the pointer and not after it. */
const AHEAD_MS = 150;
/** The pointer moves freely in this much of the view, from its middle, before the view moves. */
const FREE_SHARE = 0.45;
/** Once it moves, it goes on until the pointer is this near the middle. */
const ARRIVED = 0.02;
/** Roughly how long the view takes to catch up. */
const CATCH_UP_S = 0.32;

/** Where the view should look to keep the pointer in it, as calmly as a person would film it. */
export function followPath({
  cursor,
  crop,
  span: { startMs, endMs },
  scale,
}: {
  cursor: CursorTrack;
  crop: Crop;
  span: Range;
  scale: number;
}): ZoomPath {
  const points = inPicture(cursor, crop).filter((point) => !Number.isNaN(point.x));
  if (points.length === 0) return [];
  let index = 0;
  const pointerAt = (ms: number) => {
    while (index < points.length - 1 && points[index + 1].t <= ms) index++;
    const [from, to] = [points[index], points[index + 1]];
    if (!to || ms <= from.t) return from;
    const share = (ms - from.t) / (to.t - from.t);
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
  };

  const half = 0.5 / scale;
  const free = half * FREE_SHARE;
  const inside = (value: number) => clamp(value, half, 1 - half);
  // Starts on what it's zooming in to, not on the way there.
  const settledMs = Math.min(startMs + LEAD_MS, endMs);
  const first = pointerAt(settledMs);
  const axes = {
    x: { aim: inside(first.x), at: inside(first.x), speed: 0 },
    y: { aim: inside(first.y), at: inside(first.y), speed: 0 },
  };
  const sampleMs = Math.max(SAMPLE_MS, (endMs - startMs) / (MAX_PATH_POINTS - 2));
  const round = (value: number) => Math.round(clamp(value, 0, 1) * 10_000) / 10_000;
  const pull = 2 / CATCH_UP_S;
  const dt = STEP_MS / 1000;
  let isChasing = false;
  const path: ZoomPath = [];
  const keep = (ms: number) =>
    path.push([Math.min(Math.round(ms), endMs), round(axes.x.at), round(axes.y.at)]);
  keep(startMs);
  let nextSample = startMs + sampleMs;
  for (let ms = startMs + STEP_MS; ms < endMs; ms += STEP_MS) {
    if (ms > settledMs) {
      const pointer = pointerAt(ms + AHEAD_MS);
      const goal = { x: inside(pointer.x), y: inside(pointer.y) };
      const isFurther = (than: number, from: "aim" | "at") =>
        Math.abs(goal.x - axes.x[from]) > than || Math.abs(goal.y - axes.y[from]) > than;
      isChasing = isChasing ? isFurther(ARRIVED, "at") : isFurther(free, "aim");
      for (const name of ["x", "y"] as const) {
        const axis = axes[name];
        if (isChasing) axis.aim = goal[name];
        // A critically damped spring: quick to catch up, and it never swings past.
        axis.speed += (pull * pull * (axis.aim - axis.at) - 2 * pull * axis.speed) * dt;
        axis.at += axis.speed * dt;
      }
    }
    if (ms >= nextSample) {
      keep(ms);
      nextSample += sampleMs;
    }
  }
  if (endMs - path[path.length - 1][0] >= 1) keep(endMs);
  return path.slice(0, MAX_PATH_POINTS);
}

/** The same zoom, looking wherever the pointer goes during it. */
export function withFollow(zoom: Zoom, cursor: CursorTrack, crop: Crop): Zoom {
  const path = followPath({ cursor, crop, span: zoom, scale: zoom.scale });
  return path.length > 0 ? { ...zoom, x: path[0][1], y: path[0][2], path } : zoom;
}

/** Looks towards the middle of the picture, or follows the pointer when it was recorded. */
export function newZoom(
  span: { id: string } & Range,
  { cursor, crop }: { cursor: CursorTrack | undefined; crop: Crop },
): Zoom {
  const zoom = { ...span, x: 0.5, y: 0.5, scale: AUTO_ZOOM_SCALE };
  return cursor ? withFollow(zoom, cursor, crop) : zoom;
}

/** After a change, zooms that were moved, resized or cropped around find the pointer again. */
export function refollow(before: Edit, after: Edit, cursor: CursorTrack | undefined): Edit {
  const isCropped = before.crop !== after.crop;
  if (!cursor || (before.zooms === after.zooms && !isCropped)) return after;
  const known = new Map(before.zooms.map((zoom) => [zoom.id, zoom]));
  const isStale = (zoom: Zoom) => {
    const old = known.get(zoom.id);
    if (!zoom.path || !old) return false;
    const isSame =
      old.startMs === zoom.startMs && old.endMs === zoom.endMs && old.scale === zoom.scale;
    return isCropped || !isSame;
  };
  if (!after.zooms.some(isStale)) return after;
  return {
    ...after,
    zooms: after.zooms.map((zoom) => (isStale(zoom) ? withFollow(zoom, cursor, after.crop) : zoom)),
  };
}

/* Choosing when */

/** When to zoom in: a stretch around each rest, with close ones joined. */
function stretchesOf(rests: Rest[], durationMs: number): Range[] {
  const stretches: Range[] = [];
  let last: Rest | null = null;
  for (const rest of rests) {
    const isSamePlace = last !== null && Math.hypot(rest.x - last.x, rest.y - last.y) < SAME_PLACE;
    last = rest;
    // The pointer resting where it started, before anything happens, isn't pointing at anything.
    if (rest.startMs < 300 && stretches.length === 0 && rests.length > 1) continue;
    const startMs = Math.max(0, rest.startMs - LEAD_MS);
    const endMs = Math.min(durationMs, rest.endMs + HOLD_MS, startMs + LONGEST_ZOOM_MS);
    const before = stretches.at(-1);
    if (before && startMs - before.endMs < JOIN_MS && endMs - before.startMs <= LONGEST_JOINED_MS) {
      before.endMs = Math.max(before.endMs, endMs);
    } else if (!isSamePlace || !before) stretches.push({ startMs, endMs });
  }
  return stretches;
}

/**
 * New zooms that follow a recording's pointer track. They never overlap each other or
 * `existing`, the zooms already there, and their ids start with "auto" so they can be
 * replaced as a set.
 */
export function autoZooms({
  cursor,
  crop,
  durationMs,
  existing,
}: {
  cursor: CursorTrack;
  crop: Crop;
  durationMs: number;
  existing: readonly Zoom[];
}): Zoom[] {
  const stretches = stretchesOf(findRests(inPicture(cursor, crop)), durationMs);
  const taken = existing.map(({ startMs, endMs }) => ({ startMs, endMs }));
  const made: Zoom[] = [];
  for (const stretch of stretches) {
    let { startMs, endMs } = stretch;
    if (endMs - startMs < SHORTEST_ZOOM_MS)
      endMs = Math.min(durationMs, startMs + SHORTEST_ZOOM_MS);
    // Gives way to whatever is already there.
    for (const span of taken) {
      if (span.endMs + GAP_MS <= startMs || span.startMs - GAP_MS >= endMs) continue;
      if (span.startMs <= startMs) startMs = span.endMs + GAP_MS;
      else endMs = span.startMs - GAP_MS;
    }
    if (endMs - startMs < SHORTEST_ZOOM_MS * 0.75) continue;
    const zoom = withFollow(
      {
        id: `auto${made.length.toString(36)}${Math.round(startMs).toString(36)}`.slice(0, 32),
        startMs: Math.round(startMs),
        endMs: Math.round(endMs),
        x: 0.5,
        y: 0.5,
        scale: AUTO_ZOOM_SCALE,
      },
      cursor,
      crop,
    );
    made.push(zoom);
    taken.push(zoom);
    if (made.length + existing.length >= MOST) break;
  }
  return made;
}

export const isAutoZoom = (zoom: Zoom) => zoom.id.startsWith("auto");

/** The edit without its auto zooms. Zooms people made themselves stay. */
export const withoutAutoZooms = (edit: Edit): Edit => ({
  ...edit,
  zooms: edit.zooms.filter((zoom) => !isAutoZoom(zoom)),
});

/** The edit with fresh auto zooms in place of any it had, so they never pile up. */
export function withAutoZooms(edit: Edit, cursor: CursorTrack, durationMs: number): Edit {
  const own = withoutAutoZooms(edit);
  const made = autoZooms({ cursor, crop: edit.crop, durationMs, existing: own.zooms });
  return { ...own, zooms: [...own.zooms, ...made] };
}

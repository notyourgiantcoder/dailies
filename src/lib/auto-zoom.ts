import type { Crop, Zoom } from "./edit";
import type { CursorTrack } from "./recording";

/**
 * Zooms from where the pointer rested while recording. People move the pointer to something,
 * then stop on it while they click or talk about it: each of those rests becomes a zoom
 * towards it, eased in a little before and held a little after.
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * New zooms for the rests in a recording's pointer track. They never overlap each other or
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
  const rests = findRests(inPicture(cursor, crop));
  const taken = existing.map(({ startMs, endMs }) => ({ startMs, endMs }));
  const made: Zoom[] = [];
  let last: Rest | null = null;
  for (const rest of rests) {
    const isSamePlace = last !== null && Math.hypot(rest.x - last.x, rest.y - last.y) < SAME_PLACE;
    last = rest;
    // The pointer resting where it started, before anything happens, isn't pointing at anything.
    if (rest.startMs < 300 && made.length === 0 && rests.length > 1) continue;
    if (isSamePlace && made.length > 0) continue;

    let startMs = Math.max(0, rest.startMs - LEAD_MS);
    let endMs = Math.min(durationMs, rest.endMs + HOLD_MS);
    endMs = Math.min(endMs, startMs + LONGEST_ZOOM_MS);
    if (endMs - startMs < SHORTEST_ZOOM_MS)
      endMs = Math.min(durationMs, startMs + SHORTEST_ZOOM_MS);
    // Gives way to whatever is already there.
    for (const span of taken) {
      if (span.endMs + GAP_MS <= startMs || span.startMs - GAP_MS >= endMs) continue;
      if (span.startMs <= startMs) startMs = span.endMs + GAP_MS;
      else endMs = span.startMs - GAP_MS;
    }
    if (endMs - startMs < SHORTEST_ZOOM_MS * 0.75) continue;
    const zoom: Zoom = {
      id: `auto${made.length.toString(36)}${Math.round(startMs).toString(36)}`.slice(0, 32),
      startMs: Math.round(startMs),
      endMs: Math.round(endMs),
      // Not right at the edge, where a zoom can't centre anyway.
      x: clamp(rest.x, 0.02, 0.98),
      y: clamp(rest.y, 0.02, 0.98),
      scale: AUTO_ZOOM_SCALE,
    };
    made.push(zoom);
    taken.push(zoom);
    if (made.length + existing.length >= MOST) break;
  }
  return made;
}

export const isAutoZoom = (zoom: Zoom) => zoom.id.startsWith("auto");

import { describe, expect, it } from "vitest";
import {
  autoZooms,
  findRests,
  followPath,
  isAutoZoom,
  newZoom,
  refollow,
  withAutoZooms,
  withoutAutoZooms,
} from "@/lib/auto-zoom";
import { DEFAULT_EDIT, editSchema, FULL_CROP, MAX_PATH_POINTS, type Zoom } from "@/lib/edit";
import type { CursorTrack } from "@/lib/recording";
import { zoomAt } from "@/lib/timeline";

/** A pointer that glides from place to place and rests at each for a while. */
function track(stops: { x: number; y: number; atMs: number; restMs: number }[]): CursorTrack {
  const points: CursorTrack = [];
  let from = { x: 0.5, y: 0.5 };
  let t = 0;
  for (const stop of stops) {
    for (; t < stop.atMs; t += 100) {
      const share = Math.min(1, (t - (stop.atMs - 600)) / 600);
      const k = Math.max(0, share);
      points.push([t, from.x + (stop.x - from.x) * k, from.y + (stop.y - from.y) * k]);
    }
    for (; t < stop.atMs + stop.restMs; t += 100) points.push([t, stop.x, stop.y]);
    from = stop;
  }
  return points;
}

describe("auto zoom", () => {
  it("zooms towards each place the pointer rests", () => {
    const cursor = track([
      { x: 0.2, y: 0.3, atMs: 2000, restMs: 1500 },
      { x: 0.8, y: 0.7, atMs: 9000, restMs: 2000 },
    ]);
    const zooms = autoZooms({ cursor, crop: FULL_CROP, durationMs: 15000, existing: [] });
    expect(zooms).toHaveLength(2);
    // As near as the zoomed picture goes without showing past its edge.
    expect(zooms[0].x).toBeCloseTo(0.5 / 1.8, 2);
    expect(zooms[0].y).toBeCloseTo(0.3, 2);
    expect(zooms[1].y).toBeCloseTo(0.7, 2);
    expect(zooms[0].startMs).toBeLessThan(2000);
    expect(zooms[0].endMs).toBeLessThanOrEqual(zooms[1].startMs);
  });

  it("ignores a pointer that only passes through", () => {
    const cursor: CursorTrack = Array.from({ length: 40 }, (_, i) => [i * 100, i / 40, 0.5]);
    expect(findRests(cursor.map(([t, x, y]) => ({ t, x, y })))).toEqual([]);
  });

  it("works in the picture's own terms after a crop", () => {
    const cursor = track([{ x: 0.75, y: 0.75, atMs: 1500, restMs: 1500 }]);
    const crop = { x: 0.5, y: 0.5, width: 0.5, height: 0.5 };
    const [zoom] = autoZooms({ cursor, crop, durationMs: 6000, existing: [] });
    expect(zoom.x).toBeCloseTo(0.5, 2);
    expect(zoom.y).toBeCloseTo(0.5, 2);
  });

  it("leaves room for zooms already there", () => {
    const cursor = track([{ x: 0.3, y: 0.3, atMs: 3000, restMs: 3000 }]);
    const existing: Zoom[] = [{ id: "mine", startMs: 2000, endMs: 4000, x: 0.5, y: 0.5, scale: 2 }];
    const zooms = autoZooms({ cursor, crop: FULL_CROP, durationMs: 10000, existing });
    for (const zoom of zooms) expect(zoom.startMs).toBeGreaterThanOrEqual(4000);
  });

  it("caps a long rest, which is someone talking rather than pointing", () => {
    const cursor = track([{ x: 0.4, y: 0.6, atMs: 1000, restMs: 20000 }]);
    const [zoom] = autoZooms({ cursor, crop: FULL_CROP, durationMs: 30000, existing: [] });
    expect(zoom.endMs - zoom.startMs).toBeLessThanOrEqual(6000);
  });
});

describe("following the cursor", () => {
  const twoStops = track([
    { x: 0.3, y: 0.3, atMs: 2000, restMs: 1500 },
    { x: 0.7, y: 0.7, atMs: 5000, restMs: 2000 },
  ]);

  it("glides between places close in time, in one zoom", () => {
    const zooms = autoZooms({ cursor: twoStops, crop: FULL_CROP, durationMs: 12000, existing: [] });
    expect(zooms).toHaveLength(1);
    const [early, late] = [zoomAt(zooms, 2800), zoomAt(zooms, 6500)];
    expect(early).toMatchObject({ scale: 1.8 });
    expect(early.x).toBeLessThan(0.4);
    expect(late.x).toBeGreaterThan(0.6);
  });

  it("always keeps the pointer in view, and moves without jumps", () => {
    const span = { startMs: 1500, endMs: 7000 };
    const zoom = { id: "z", ...span, x: 0.5, y: 0.5, scale: 1.8 };
    const path = followPath({ cursor: twoStops, crop: FULL_CROP, span, scale: 1.8 });
    const zooms = [{ ...zoom, path }];
    let last = zoomAt(zooms, 2300);
    for (let ms = 2300; ms <= 6300; ms += 1000 / 60) {
      const now = zoomAt(zooms, ms);
      const [, x, y] = twoStops.findLast(([t]) => t <= ms)!;
      expect(Math.abs(x - now.x)).toBeLessThan(0.5 / 1.8);
      expect(Math.abs(y - now.y)).toBeLessThan(0.5 / 1.8);
      expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(0.03);
      last = now;
    }
  });

  it("holds still while the pointer only fidgets", () => {
    const fidget: CursorTrack = Array.from({ length: 50 }, (_, i) => [
      i * 100,
      0.5 + 0.03 * Math.sin(i),
      0.5 + 0.03 * Math.cos(i),
    ]);
    const span = { startMs: 0, endMs: 4900 };
    const path = followPath({ cursor: fidget, crop: FULL_CROP, span, scale: 1.8 });
    expect(new Set(path.map(([, x, y]) => `${x} ${y}`)).size).toBe(1);
  });

  it("fits a whole long video in what can be saved", () => {
    const long: CursorTrack = Array.from({ length: 12_000 }, (_, i) => [
      i * 50,
      0.5 + 0.4 * Math.sin(i / 40),
      0.5 + 0.4 * Math.cos(i / 25),
    ]);
    const zoom = newZoom(
      { id: "z", startMs: 0, endMs: 600_000 },
      { cursor: long, crop: FULL_CROP },
    );
    expect(zoom.path!.length).toBeLessThanOrEqual(MAX_PATH_POINTS);
    expect(zoom.path!.at(-1)![0]).toBe(600_000);
    expect(editSchema.safeParse({ ...DEFAULT_EDIT, zooms: [zoom] }).success).toBe(true);
  });

  it("turns on and off as one, leaving zooms made by hand", () => {
    const mine: Zoom = { id: "mine", startMs: 9000, endMs: 11000, x: 0.5, y: 0.5, scale: 2 };
    const before = { ...DEFAULT_EDIT, zooms: [mine] };
    const on = withAutoZooms(before, twoStops, 12000);
    expect(on.zooms.filter(isAutoZoom)).toHaveLength(1);
    expect(withAutoZooms(on, twoStops, 12000)).toEqual(on);
    expect(withoutAutoZooms(on)).toEqual(before);
  });

  it("finds the pointer again when a zoom is moved, but not one held still by hand", () => {
    const context = { cursor: twoStops, crop: FULL_CROP };
    const zoom = newZoom({ id: "z", startMs: 1500, endMs: 4000 }, context);
    const before = { ...DEFAULT_EDIT, zooms: [zoom] };
    const moved = { ...before, zooms: [{ ...zoom, startMs: 5000, endMs: 7000 }] };
    const after = refollow(before, moved, twoStops);
    expect(after.zooms[0].x).toBeCloseTo(0.7, 1);
    expect(after.zooms[0].path![0][0]).toBe(5000);

    const held = { ...before, zooms: [{ ...zoom, path: undefined }] };
    const heldMoved = { ...held, zooms: [{ ...held.zooms[0], startMs: 5000, endMs: 7000 }] };
    expect(refollow(held, heldMoved, twoStops)).toBe(heldMoved);
    expect(refollow(before, before, twoStops)).toBe(before);
  });
});

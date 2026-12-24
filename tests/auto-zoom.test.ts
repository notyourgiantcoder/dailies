import { describe, expect, it } from "vitest";
import { autoZooms, findRests } from "@/lib/auto-zoom";
import { FULL_CROP, type Zoom } from "@/lib/edit";
import type { CursorTrack } from "@/lib/recording";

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
      { x: 0.8, y: 0.7, atMs: 6000, restMs: 2000 },
    ]);
    const zooms = autoZooms({ cursor, crop: FULL_CROP, durationMs: 12000, existing: [] });
    expect(zooms).toHaveLength(2);
    expect(zooms[0].x).toBeCloseTo(0.2, 2);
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

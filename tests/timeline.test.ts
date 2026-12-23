import { describe, expect, it } from "vitest";
import type { Clip, Scene, Zoom } from "@/lib/edit";
import {
  adjustSpan,
  clipsOf,
  gapAround,
  gapsBetween,
  layoutAt,
  nearestKept,
  placeSpan,
  splitClip,
  stackSpans,
  toSource,
  totalLength,
  toWatched,
  zoomAt,
} from "@/lib/timeline";

const clip = (id: string, startMs: number, endMs: number, speed = 1): Clip => ({
  id,
  startMs,
  endMs,
  speed,
});
const zoom = (id: string, startMs: number, endMs: number): Zoom => ({
  id,
  startMs,
  endMs,
  x: 0.5,
  y: 0.5,
  scale: 2,
});

describe("clips", () => {
  it("keeps the whole video when nothing was cut", () => {
    expect(clipsOf([], 9000)).toMatchObject([{ startMs: 0, endMs: 9000, speed: 1 }]);
  });
  it("finds what was cut out", () => {
    expect(gapsBetween([clip("a", 1000, 4000), clip("b", 6000, 9000)], 9000)).toEqual([
      { startMs: 0, endMs: 1000 },
      { startMs: 4000, endMs: 6000 },
    ]);
  });
  it("ignores parts past the end of the video", () => {
    expect(clipsOf([clip("a", 0, 12_000), clip("b", 13_000, 15_000)], 10_000)).toEqual([
      clip("a", 0, 10_000),
    ]);
  });

  // Keeps 1-3 s, cuts 3-5 s, then plays 5-9 s at double speed.
  const clips = [clip("a", 1000, 3000), clip("b", 5000, 9000, 2)];
  it("adds up what is left after cuts and speed changes", () => {
    expect(totalLength(clips)).toBe(4000);
  });
  it("converts between original and watched time", () => {
    expect(toWatched(clips, 2000)).toBe(1000);
    expect(toWatched(clips, 4000)).toBe(2000);
    expect(toWatched(clips, 7000)).toBe(3000);
    for (const watched of [0, 700, 2000, 3500]) {
      expect(toWatched(clips, toSource(clips, watched))).toBeCloseTo(watched);
    }
  });
  it("moves out of a cut to the nearest kept moment", () => {
    expect(nearestKept(clips, 3400)).toBe(3000);
    expect(nearestKept(clips, 4800)).toBe(5000);
    expect(nearestKept(clips, 6000)).toBe(6000);
  });
  it("splits only where both halves are long enough", () => {
    expect(splitClip(clips, 2000, "new")).toEqual([
      clip("a", 1000, 2000),
      clip("new", 2000, 3000),
      clips[1],
    ]);
    expect(splitClip(clips, 1100, "new")).toEqual(clips);
  });
});

describe("zoomAt", () => {
  const zooms = [zoom("a", 2000, 6000)];
  it("is off outside a zoom and at its edges", () => {
    expect(zoomAt(zooms, 1000).scale).toBe(1);
    expect(zoomAt(zooms, 2000).scale).toBe(1);
  });
  it("eases in to full strength", () => {
    const [early, later] = [zoomAt(zooms, 2200).scale, zoomAt(zooms, 2500).scale];
    expect(early).toBeGreaterThan(1);
    expect(later).toBeGreaterThan(early);
    expect(zoomAt(zooms, 4000).scale).toBe(2);
  });
});

describe("layoutAt", () => {
  const scenes: Scene[] = [
    { id: "a", startMs: 2000, endMs: 5000, layout: "camera" },
    { id: "b", startMs: 5000, endMs: 8000, layout: "split" },
  ];
  it("uses the usual layout away from scenes", () => {
    expect(layoutAt(scenes, "both", 1000)).toMatchObject({ to: "both", progress: 1 });
  });
  it("changes from whatever came before", () => {
    expect(layoutAt(scenes, "both", 2100)).toMatchObject({ from: "both", to: "camera" });
    expect(layoutAt(scenes, "both", 5100)).toMatchObject({ from: "camera", to: "split" });
    expect(layoutAt(scenes, "both", 8100)).toMatchObject({ from: "split", to: "both" });
  });
});

describe("spans on the timeline", () => {
  const zooms = [zoom("a", 0, 2000), zoom("b", 5000, 7000)];
  it("finds the free space around a moment", () => {
    expect(gapAround(zooms, 3000, 10_000)).toEqual({ startMs: 2000, endMs: 5000 });
  });
  it("fits a new span into the space there is", () => {
    expect(placeSpan(zooms, 2200, 5000, 10_000)).toEqual({ startMs: 2000, endMs: 5000 });
    expect(placeSpan(zooms, 6000, 3000, 10_000)).toBeNull();
  });
  it("stops a moved span at its neighbour", () => {
    const room = { startMs: 2000, endMs: 10_000 };
    expect(adjustSpan(zooms[1], "body", -9000, room)).toMatchObject({ startMs: 2000, endMs: 4000 });
  });
  it("never lets a resized span disappear", () => {
    const room = { startMs: 2000, endMs: 10_000 };
    expect(adjustSpan(zooms[1], "end", -9000, room)).toMatchObject({ endMs: 5500 });
  });
  it("stacks overlapping spans in rows", () => {
    const rows = stackSpans([zoom("a", 0, 4000), zoom("b", 1000, 3000), zoom("c", 4000, 6000)]);
    expect(rows.map((row) => row.map(({ id }) => id))).toEqual([["a", "c"], ["b"]]);
  });
});

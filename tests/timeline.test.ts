import { describe, expect, it } from "vitest";
import type { Zoom } from "@/lib/recording";
import {
  adjustZoom,
  gapAround,
  moveTrim,
  playableRange,
  zoomAt,
  zoomTransform,
} from "@/lib/timeline";

const zoom = (id: string, startMs: number, endMs: number): Zoom => ({
  id,
  startMs,
  endMs,
  x: 0.5,
  y: 0.5,
  scale: 2,
});

describe("playableRange", () => {
  it("covers the whole video when nothing is trimmed", () => {
    expect(playableRange({ startMs: 0, endMs: null }, 9000)).toEqual({ startMs: 0, endMs: 9000 });
  });
  it("stays inside a video shorter than the trim", () => {
    expect(playableRange({ startMs: 8000, endMs: 12000 }, 5000)).toEqual({
      startMs: 5000,
      endMs: 5000,
    });
  });
});

describe("moveTrim", () => {
  it("never lets the handles cross", () => {
    expect(moveTrim({ startMs: 0, endMs: 4000 }, "start", 9000, 10000).startMs).toBe(3000);
    expect(moveTrim({ startMs: 4000, endMs: 9000 }, "end", 0, 10000).endMs).toBe(5000);
  });
});

describe("zoomAt", () => {
  const zooms = [zoom("a", 2000, 6000)];
  it("is off outside a zoom and at its edges", () => {
    expect(zoomAt(zooms, 1000).scale).toBe(1);
    expect(zoomAt(zooms, 2000).scale).toBe(1);
  });
  it("reaches full strength in the middle", () => {
    expect(zoomAt(zooms, 4000).scale).toBe(2);
  });
  it("eases smoothly on the way in", () => {
    const early = zoomAt(zooms, 2200).scale;
    const later = zoomAt(zooms, 2500).scale;
    expect(early).toBeGreaterThan(1);
    expect(later).toBeGreaterThan(early);
    expect(later).toBeLessThan(2);
  });
});

describe("zoomTransform", () => {
  it("stops at the video's edge instead of showing past it", () => {
    expect(zoomTransform({ scale: 2, x: 0, y: 1 })).toBe(
      "translate(0.000%, -100.000%) scale(2.0000)",
    );
  });
});

describe("zooms on the timeline", () => {
  const zooms = [zoom("a", 0, 2000), zoom("b", 5000, 7000)];
  it("finds the free space around a moment", () => {
    expect(gapAround(zooms, 3000, 10000)).toEqual({ startMs: 2000, endMs: 5000 });
  });
  it("stops a dragged zoom at its neighbour", () => {
    const moved = adjustZoom(zooms, "b", "body", -9000, 10000).find((z) => z.id === "b");
    expect(moved).toMatchObject({ startMs: 2000, endMs: 4000 });
  });
  it("keeps a resized zoom at least a second long", () => {
    const resized = adjustZoom(zooms, "b", "end", -9000, 10000).find((z) => z.id === "b");
    expect(resized).toMatchObject({ startMs: 5000, endMs: 6000 });
  });
});

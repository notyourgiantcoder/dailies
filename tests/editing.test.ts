import { describe, expect, it } from "vitest";
import type { Clip } from "@/lib/edit";
import { findBuffers, findSilences, PACES } from "@/lib/silence";
import { keptShare, removeRanges, restoreRange } from "@/lib/timeline";
import { captionAt, isFiller, spreadWords, toCaptions } from "@/lib/words";

let n = 0;
const id = () => `n${++n}`;
const all: Clip[] = [{ id: "a", startMs: 0, endMs: 10_000, speed: 1 }];

describe("cutting by time", () => {
  it("cuts a stretch out of the middle and keeps the speed", () => {
    const fast = [{ ...all[0], speed: 2 }];
    const next = removeRanges(fast, [{ startMs: 2000, endMs: 3000 }], id);
    expect(next.map(({ startMs, endMs, speed }) => [startMs, endMs, speed])).toEqual([
      [0, 2000, 2],
      [3000, 10_000, 2],
    ]);
    expect(next[0].id).toBe("a");
  });

  it("drops slivers and never removes everything", () => {
    expect(removeRanges(all, [{ startMs: 30, endMs: 9980 }], id)).toEqual(all);
    expect(removeRanges(all, [{ startMs: 0, endMs: 10_000 }], id)).toEqual(all);
  });

  it("brings a cut back and measures what is kept", () => {
    const cut = removeRanges(all, [{ startMs: 2000, endMs: 4000 }], id);
    expect(keptShare(cut, { startMs: 1000, endMs: 3000 })).toBeCloseTo(0.5);
    const back = restoreRange(cut, { startMs: 1500, endMs: 4500 }, id);
    expect(keptShare(back, { startMs: 0, endMs: 10_000 })).toBe(1);
    expect(back).toHaveLength(3);
  });
});

describe("silences", () => {
  // 50 ms steps: talk, a 2 s pause, talk, then quiet to the end.
  const levels = new Float32Array([
    ...Array(20).fill(0.5),
    ...Array(40).fill(0.001),
    ...Array(20).fill(0.4),
    ...Array(10).fill(0.002),
  ]);
  const loudness = { levels, stepMs: 50 };

  it("finds pauses longer than the pace allows, leaving a little air", () => {
    expect(findSilences(loudness, PACES.natural)).toEqual([{ startMs: 1250, endMs: 2750 }]);
    expect(findSilences(loudness, PACES.faster)).toHaveLength(2);
  });

  it("finds the quiet at the start and the end", () => {
    const quietStart = {
      levels: new Float32Array([0, 0, 0, 0, 0, 0, 0.5, 0.5, 0, 0, 0, 0]),
      stepMs: 100,
    };
    expect(findBuffers(quietStart, 100)).toEqual([
      { startMs: 0, endMs: 500 },
      { startMs: 900, endMs: 1200 },
    ]);
  });
});

describe("words and subtitles", () => {
  it("spreads a sentence's words across its time", () => {
    const words = spreadWords([{ startMs: 0, endMs: 1000, text: "So um hello" }]);
    expect(words.map(({ text }) => text)).toEqual(["So", "um", "hello"]);
    expect(words[0].startMs).toBe(0);
    expect(words.at(-1)!.endMs).toBe(1000);
    expect(words.filter(isFiller).map(({ text }) => text)).toEqual(["um"]);
  });

  it("breaks subtitles at sentence ends and pauses, leaving fillers out", () => {
    const captions = toCaptions([
      { startMs: 0, endMs: 300, text: "Hi" },
      { startMs: 300, endMs: 600, text: "there." },
      { startMs: 700, endMs: 900, text: "Uh," },
      { startMs: 900, endMs: 1200, text: "Next" },
      { startMs: 3000, endMs: 3300, text: "later" },
    ]);
    expect(captions.map((caption) => caption.words.map(({ text }) => text).join(" "))).toEqual([
      "Hi there.",
      "Next",
      "later",
    ]);
    expect(captionAt(captions, 1500)?.words[0].text).toBe("Next");
    expect(captionAt(captions, 2500)).toBeUndefined();
  });
});

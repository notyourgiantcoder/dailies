import { describe, expect, it } from "vitest";
import { toTranscriptLines, transcriptForModel } from "@/lib/transcript";

describe("toTranscriptLines", () => {
  it("joins single words into sentences", () => {
    const words = ["Hello", "there.", "This", "is", "the", "dashboard."].map((text, index) => ({
      text,
      startSecond: index * 0.5,
      endSecond: index * 0.5 + 0.4,
    }));
    expect(toTranscriptLines(words)).toEqual([
      { startMs: 0, endMs: 900, text: "Hello there." },
      { startMs: 1000, endMs: 2900, text: "This is the dashboard." },
    ]);
  });

  it("breaks long speech without full stops into lines of about twelve seconds", () => {
    const words = Array.from({ length: 30 }, (_, index) => ({
      text: "and",
      startSecond: index,
      endSecond: index + 0.5,
    }));
    const lines = toTranscriptLines(words);
    expect(lines.map((line) => line.startMs)).toEqual([0, 12_000, 24_000]);
  });

  it("drops empty pieces and keeps whole segments as they are", () => {
    const lines = toTranscriptLines([
      { text: "  ", startSecond: 0, endSecond: 1 },
      { text: "First part.", startSecond: 1, endSecond: 4 },
      { text: "Second part.", startSecond: 65, endSecond: 70 },
    ]);
    expect(transcriptForModel(lines)).toBe("[0:01] First part.\n[1:05] Second part.");
  });
});

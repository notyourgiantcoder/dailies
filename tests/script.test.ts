import { describe, expect, it } from "vitest";
import { DEFAULT_EDIT, readEdit, type ScriptChange } from "@/lib/edit";
import type { AiNotes } from "@/lib/recording";
import { linesOf, scriptOf, subtitleWords, wordsOf, writeInScript } from "@/lib/script";
import { toCaptions } from "@/lib/words";

const word = (text: string, startMs: number, endMs = startMs + 400) => ({ text, startMs, endMs });
const words = [word("Our", 0), word("knew", 400), word("page.", 800), word("Bye", 3000)];
const notes: AiNotes = {
  status: "ready",
  words,
  transcript: [{ startMs: 0, endMs: 3400, text: "Our knew page. Bye" }],
};
const texts = (list: readonly { text: string }[]) => list.map(({ text }) => text).join(" ");
const write = (
  changes: ScriptChange[],
  index: number,
  kind: "correct" | "add",
  text: string,
): ScriptChange[] => writeInScript(changes, scriptOf(notes, changes)[index], kind, text, "id");

describe("writing in the script", () => {
  it("corrects a word and adds text, and takes either back", () => {
    const corrected = write([], 1, "correct", " new ");
    expect(scriptOf(notes, corrected)[1]).toMatchObject({ text: "new", was: "knew" });
    const both = write(corrected, 1, "add", "pricing   and plans");
    expect(texts(subtitleWords(scriptOf(notes, both)))).toBe("Our new pricing and plans page. Bye");
    expect(write(both, 1, "add", "")).toEqual(corrected);
    expect(write(corrected, 1, "correct", "knew")).toEqual([]);
    expect(write(corrected, 1, "correct", "")).toEqual([]);
    expect(write(corrected, 1, "correct", "brand new")).toHaveLength(1);
  });

  it("gives added text the pause after its word, without running into the next one", () => {
    const shown = subtitleWords(scriptOf(notes, write([], 2, "add", "See the link")));
    const added = shown.slice(2, 6);
    expect(texts(added)).toBe("page. See the link");
    expect(added[0].startMs).toBe(800);
    expect(added.at(-1)!.endMs).toBe(2400);
    expect(shown.at(-1)).toEqual(words[3]);

    const squeezed = subtitleWords(scriptOf(notes, write([], 0, "add", "very own")));
    expect(squeezed.find(({ text }) => text === "own")!.endMs).toBe(400);
    expect(squeezed.every(({ startMs, endMs }) => endMs > startMs)).toBe(true);
  });

  it("shows added text in the subtitles until its word is cut", () => {
    const script = scriptOf(notes, write([], 2, "add", "See the link."));
    const captions = (isKept?: (word: { startMs: number }) => boolean) =>
      toCaptions(subtitleWords(script, isKept)).map((caption) => texts(caption.words));
    expect(captions()).toEqual(["Our knew page.", "See the link.", "Bye"]);
    expect(captions(({ startMs }) => startMs !== 800)).toEqual(["Our knew", "Bye"]);
  });

  it("keeps added text out of the words that can be cut, and puts it in the transcript", () => {
    const changes = write(write([], 1, "correct", "brand new"), 1, "add", "pricing");
    expect(texts(wordsOf(notes, changes))).toBe("Our brand new page. Bye");
    expect(texts(linesOf(notes, changes))).toBe("Our brand new pricing page. Bye");
    expect(linesOf(notes, [])).toBe(notes.transcript);
    expect(linesOf({ ...notes, transcript: undefined }, changes)).toEqual([]);
  });

  it("opens edits saved before this existed", () => {
    const old = { ...DEFAULT_EDIT, aspect: "square", script: undefined };
    expect(readEdit(old as unknown as typeof DEFAULT_EDIT, 4000)).toMatchObject({
      aspect: "square",
      script: [],
    });
  });
});

import { MAX_SCRIPT_TEXT, type ScriptChange } from "./edit";
import type { AiNotes, TranscriptLine } from "./recording";
import { toTranscriptLines } from "./transcript";
import { spokenWords, spreadWords, type Word } from "./words";

/** A spoken word as the script shows it, with whatever the person wrote there. */
export type ScriptWord = Word & {
  /** What was heard, when the person corrected it. */
  was?: string;
  /** Text the person added after this word. */
  added?: string;
};

/** How long added text gets in the pause after its word, for each of its words. */
const ADDED_WORD_MS = 400;

const isAt = (change: ScriptChange, word: ScriptWord, was: string | null) =>
  change.atMs === word.startMs && change.was === was;

/** The words that were said, with the person's corrections and added text. */
export function scriptOf(
  notes: AiNotes | undefined,
  changes: readonly ScriptChange[],
): ScriptWord[] {
  const words = spokenWords(notes);
  if (changes.length === 0) return words;
  return words.map((word) => {
    const correction = changes.find((change) => isAt(change, word, word.text));
    const added = changes.find((change) => isAt(change, word, null));
    return {
      ...word,
      ...(correction && { text: correction.text, was: word.text }),
      ...(added && { added: added.text }),
    };
  });
}

/** The spoken words with their corrections, for finding and cutting. Added text isn't in the sound. */
export const wordsOf = (notes: AiNotes | undefined, changes: readonly ScriptChange[]): Word[] =>
  changes.length === 0 ? spokenWords(notes) : spreadWords(scriptOf(notes, changes));

/**
 * The words to show as subtitles. Added text shares the time of the word it follows, and any
 * pause after it, so it's cut and brought back with that word.
 */
export function subtitleWords(
  script: readonly ScriptWord[],
  isKept: (word: Word) => boolean = () => true,
): Word[] {
  return script.flatMap((word, index) => {
    if (!isKept(word)) return [];
    const { startMs, endMs, text, added } = word;
    if (!added) return spreadWords([{ startMs, endMs, text }]);
    const pauseEndMs = script[index + 1]?.startMs ?? Infinity;
    const wantedMs = endMs + added.split(" ").length * ADDED_WORD_MS;
    return spreadWords([
      { startMs, endMs: Math.max(endMs, Math.min(pauseEndMs, wantedMs)), text: `${text} ${added}` },
    ]);
  });
}

/** The transcript's lines as people read them, with the person's own words in place. */
export function linesOf(
  notes: AiNotes | undefined,
  changes: readonly ScriptChange[],
): TranscriptLine[] {
  const lines = notes?.transcript ?? [];
  if (lines.length === 0 || changes.length === 0) return lines;
  return toTranscriptLines(
    subtitleWords(scriptOf(notes, changes)).map(({ startMs, endMs, text }) => ({
      startSecond: startMs / 1000,
      endSecond: endMs / 1000,
      text,
    })),
  );
}

/**
 * Corrects a word, or adds text after it. Nothing typed takes the change away again, and so does
 * typing back the word that was heard.
 */
export function writeInScript(
  changes: readonly ScriptChange[],
  word: ScriptWord,
  kind: "correct" | "add",
  typed: string,
  id: string,
): ScriptChange[] {
  const heard = word.was ?? word.text;
  const was = kind === "add" ? null : heard;
  const text = typed.trim().replace(/\s+/g, " ").slice(0, MAX_SCRIPT_TEXT);
  const others = changes.filter((change) => !isAt(change, word, was));
  return !text || text === was ? others : [...others, { id, atMs: word.startMs, text, was }];
}

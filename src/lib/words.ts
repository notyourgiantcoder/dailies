import type { AiNotes } from "./recording";

/** One spoken word, timed in the original recording like everything else. */
export type Word = { startMs: number; endMs: number; text: string };

/**
 * Turns timed pieces of speech into words. Pieces are single words from some models and whole
 * sentences from others; a sentence's words are spread evenly across its time.
 */
export function spreadWords(pieces: readonly Word[]): Word[] {
  return pieces.flatMap(({ startMs, endMs, text }) => {
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return [];
    const total = parts.reduce((sum, part) => sum + part.length + 1, 0);
    let at = startMs;
    return parts.map((part) => {
      const length = ((endMs - startMs) * (part.length + 1)) / total;
      const word = { startMs: Math.round(at), endMs: Math.round(at + length), text: part };
      at += length;
      return word;
    });
  });
}

/** What was said, as heard. The best there is: real word timings, or the transcript's lines spread out. */
export function spokenWords(notes: AiNotes | undefined): Word[] {
  if (notes?.status !== "ready") return [];
  if (notes.words && notes.words.length > 0) return notes.words;
  return spreadWords(notes.transcript ?? []);
}

const FILLER = /^(u+m+|u+h+m*|e+r+m*|a+h+|h+m+|m+h*m+|mhm)[.,!?…]*$/i;
/** Ums and uhs: the words "Remove filler words" takes out. */
export const isFiller = (word: Word) => FILLER.test(word.text.trim());

/** A few words shown together as one subtitle. */
export type Caption = { startMs: number; endMs: number; words: Word[] };

const MAX_CAPTION_WORDS = 7;
const MAX_CAPTION_GAP_MS = 900;
/** How long a subtitle stays after its last word, unless the next one starts first. */
const LINGER_MS = 600;

/** Groups words into subtitles, breaking at sentence ends, pauses and a few words. */
export function toCaptions(words: readonly Word[]): Caption[] {
  const captions: Caption[] = [];
  let current: Caption | null = null;
  for (const word of words) {
    if (isFiller(word)) continue;
    const last = current?.words.at(-1);
    const isBreak =
      !current ||
      !last ||
      current.words.length >= MAX_CAPTION_WORDS ||
      word.startMs - last.endMs > MAX_CAPTION_GAP_MS ||
      /[.!?]["')\]]?$/.test(last.text);
    if (isBreak) {
      current = { startMs: word.startMs, endMs: word.endMs, words: [word] };
      captions.push(current);
    } else {
      current!.words.push(word);
      current!.endMs = word.endMs;
    }
  }
  return captions.map((caption, index) => ({
    ...caption,
    endMs: Math.min(caption.endMs + LINGER_MS, captions[index + 1]?.startMs ?? Infinity),
  }));
}

/** The subtitle showing at a moment, if any. */
export const captionAt = (captions: readonly Caption[], ms: number) =>
  captions.find((caption) => ms >= caption.startMs && ms < caption.endMs);

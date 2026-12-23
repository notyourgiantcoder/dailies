import type { TranscriptLine } from "./recording";

/** The longest a transcript line runs before it's broken, so lines stay easy to click. */
const LINE_MS = 12_000;

/**
 * Joins timed pieces of speech into lines. Some transcription models return whole sentences
 * and some return single words, so lines end at a full stop or after about twelve seconds.
 */
export function toTranscriptLines(
  pieces: readonly { text: string; startSecond: number; endSecond: number }[],
): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  let current: TranscriptLine | null = null;
  for (const piece of pieces) {
    const text = piece.text.trim();
    if (!text) continue;
    const startMs = Math.max(0, Math.round(piece.startSecond * 1000));
    const endMs = Math.max(startMs, Math.round(piece.endSecond * 1000));
    if (current && startMs - current.startMs < LINE_MS && !/[.!?]["')\]]?$/.test(current.text)) {
      current.text = `${current.text} ${text}`;
      current.endMs = endMs;
    } else {
      current = { startMs, endMs, text };
      lines.push(current);
    }
  }
  return lines;
}

/** "1:05 Hello there" lines, for a model to read and point back at. */
export function transcriptForModel(lines: TranscriptLine[]) {
  return lines
    .map(({ startMs, text }) => {
      const seconds = Math.floor(startMs / 1000);
      return `[${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}] ${text}`;
    })
    .join("\n");
}

import type { Range } from "./timeline";

/** How loud the sound is, measured every `stepMs`, from 0 to 1. */
export type Loudness = { levels: Float32Array; stepMs: number };

/** How eagerly "Remove silences" cuts: pauses shorter than `minMs` stay. */
export const PACES = {
  natural: { minMs: 1000, padMs: 250 },
  fast: { minMs: 600, padMs: 150 },
  faster: { minMs: 350, padMs: 80 },
} as const;
export type Pace = keyof typeof PACES;

/** Quiet means under this share of the recording's loud moments, so it adapts to every mic. */
const QUIET_SHARE = 0.08;

function quietLevel({ levels }: Loudness) {
  const sorted = Array.from(levels).sort((a, b) => a - b);
  // A loud moment is the 95th percentile: a single clap shouldn't set the bar.
  const loud = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  return Math.max(loud * QUIET_SHARE, 0.003);
}

/** Quiet stretches of at least `minMs`, shrunk by `padMs` at each end so words aren't clipped. */
export function findSilences(
  loudness: Loudness,
  { minMs, padMs }: { minMs: number; padMs: number },
) {
  const { levels, stepMs } = loudness;
  const quiet = quietLevel(loudness);
  const silences: Range[] = [];
  let from = -1;
  for (let index = 0; index <= levels.length; index++) {
    const isQuiet = index < levels.length && levels[index] < quiet;
    if (isQuiet && from < 0) from = index;
    if (!isQuiet && from >= 0) {
      const startMs = from * stepMs;
      const endMs = index * stepMs;
      if (endMs - startMs >= minMs) {
        silences.push({
          startMs: from === 0 ? 0 : startMs + padMs,
          endMs: index === levels.length ? endMs : endMs - padMs,
        });
      }
      from = -1;
    }
  }
  return silences.filter((range) => range.endMs - range.startMs > 0);
}

/** The quiet before the first word and after the last, as Tella-style "buffers". */
export function findBuffers(loudness: Loudness, padMs = 200): Range[] {
  const { levels, stepMs } = loudness;
  const quiet = quietLevel(loudness);
  const first = levels.findIndex((level) => level >= quiet);
  if (first < 0) return [];
  let last = levels.length - 1;
  while (last > 0 && levels[last] < quiet) last--;
  const endMs = levels.length * stepMs;
  const ranges: Range[] = [];
  const startCut = first * stepMs - padMs;
  if (startCut > 0) ranges.push({ startMs: 0, endMs: startCut });
  const endCut = (last + 1) * stepMs + padMs;
  if (endCut < endMs) ranges.push({ startMs: endCut, endMs });
  return ranges;
}

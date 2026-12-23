const FRAME_SECONDS = 0.04;
const SEARCH_SECONDS = 0.012;

/**
 * Speeds sound up or slows it down without changing its pitch, so voices don't
 * squeak. Short overlapping slices are taken from the sound, each nudged to the
 * spot where it best continues the one before it (the method is called WSOLA).
 */
export function stretch(channels: Float32Array[], speed: number, sampleRate: number) {
  const length = channels[0]?.length ?? 0;
  if (speed === 1 || length === 0) return channels;

  const frame = Math.round(sampleRate * FRAME_SECONDS) & ~1;
  const hop = frame / 2;
  const search = Math.round(sampleRate * SEARCH_SECONDS);
  const outputLength = Math.max(1, Math.round(length / speed));
  const output = channels.map(() => new Float32Array(outputLength + frame));
  const fade = Float32Array.from(
    { length: frame },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / frame),
  );

  let previous = 0;
  for (let at = 0; at < outputLength; at += hop) {
    const wanted = Math.round(at * speed);
    const from =
      at === 0 ? 0 : wanted + bestShift(channels[0], previous + hop, wanted, frame, search);
    for (const [index, samples] of channels.entries()) {
      for (let i = 0; i < frame; i++) {
        // The very first half-slice has nothing to overlap with, so it starts at full volume.
        const volume = at === 0 && i < hop ? 1 : fade[i];
        output[index][at + i] += (samples[from + i] ?? 0) * volume;
      }
    }
    previous = from;
  }
  return output.map((samples) => samples.subarray(0, outputLength));
}

/** How far to move so the next slice lines up with how the last one was going. */
function bestShift(
  samples: Float32Array,
  natural: number,
  wanted: number,
  frame: number,
  search: number,
) {
  let best = 0;
  let bestScore = -Infinity;
  for (let shift = -search; shift <= search; shift += 4) {
    if (wanted + shift < 0) continue;
    let score = 0;
    for (let i = 0; i < frame; i += 8) {
      score += (samples[natural + i] ?? 0) * (samples[wanted + shift + i] ?? 0);
    }
    if (score > bestScore) {
      bestScore = score;
      best = shift;
    }
  }
  return best;
}

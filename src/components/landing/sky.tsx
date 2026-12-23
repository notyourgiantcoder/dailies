import type { CSSProperties } from "react";
import { BLIMP } from "@/lib/blimp";

/**
 * Blimps crossing the sky, slowest and palest furthest away. `at` is how far along its crossing
 * each one starts, so the sky is already busy when the page opens.
 */
const FLEET = [
  { top: 5, width: 54, seconds: 210, at: 0.62, depth: "far" },
  { top: 13, width: 92, seconds: 150, at: 0.12, depth: "mid" },
  { top: 24, width: 62, seconds: 190, at: 0.86, depth: "far" },
  { top: 34, width: 150, seconds: 110, at: 0.38, depth: "mid" },
  { top: 48, width: 76, seconds: 180, at: 0.04, depth: "far" },
  { top: 57, width: 210, seconds: 84, at: 0.74, depth: "near" },
  { top: 70, width: 120, seconds: 125, at: 0.5, depth: "mid" },
  { top: 80, width: 250, seconds: 96, at: 0.2, depth: "near" },
] as const;

const DEPTH = {
  far: { opacity: 0.4, filter: "blur(0.7px)" },
  mid: { opacity: 0.62, filter: "blur(0.2px)" },
  near: { opacity: 0.88, filter: "none" },
};

/** One drawing of the logo's blimp, which every blimp in the sky reuses. */
function BlimpSymbol() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <linearGradient id="sky-ink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a3d6b" />
          <stop offset="1" stopColor="#1d1630" />
        </linearGradient>
        <linearGradient id="sky-envelope" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a58af8" />
          <stop offset="0.55" stopColor="#7350e4" />
          <stop offset="1" stopColor="#5a35c8" />
        </linearGradient>
        <radialGradient id="sky-shine" cx="0.4" cy="0.15" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id="sky-body">
          <path d={BLIMP.body} />
        </clipPath>
        <symbol id="sky-blimp" viewBox={BLIMP.viewBox}>
          <path d={BLIMP.fins} fill="url(#sky-ink)" />
          <path d={BLIMP.body} fill="url(#sky-envelope)" />
          <rect width="58" height="32" fill="url(#sky-shine)" clipPath="url(#sky-body)" />
          <rect {...BLIMP.gondola} fill="url(#sky-ink)" />
        </symbol>
      </defs>
    </svg>
  );
}

/** The hero's sky: a lavender dusk, soft haze, and the fleet drifting left to right. */
export function Sky() {
  return (
    <div aria-hidden="true" className="sky">
      <BlimpSymbol />
      <div className="sky-fleet">
        {FLEET.map(({ top, width, seconds, at, depth }, index) => (
          <div
            key={top}
            className="sky-lane"
            style={
              {
                top: `${top}%`,
                "--size": `${width}px`,
                "--t": `${seconds}s`,
                "--d": `${-at * seconds}s`,
                "--rest": at,
                "--b": `${5 + (index % 4) * 1.5}s`,
              } as CSSProperties
            }
          >
            <svg className="sky-blimp" style={DEPTH[depth]}>
              <use href="#sky-blimp" width="100%" height="100%" />
            </svg>
          </div>
        ))}
      </div>
      <div className="sky-vignette" />
      <div className="sky-ground" />
    </div>
  );
}

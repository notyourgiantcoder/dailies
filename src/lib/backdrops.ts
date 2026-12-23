import type { CSSProperties } from "react";

/**
 * Backdrops sit behind the video, modelled on a studio cyclorama: a wall that
 * curves into a lit floor. The app around the video always keeps its own theme.
 */
type Backdrop = { name: string; wall: string; floor: string };

export const BACKDROPS = {
  iris: { name: "Iris", wall: "#a08ef0", floor: "#ddd5ff" },
  midnight: { name: "Midnight", wall: "#1b1338", floor: "#4a3a8c" },
  cobalt: { name: "Cobalt", wall: "#1f3cc2", floor: "#4b6cec" },
  pool: { name: "Pool", wall: "#5ab1d4", floor: "#b2dff0" },
  pistachio: { name: "Pistachio", wall: "#a9c486", floor: "#d5e4b8" },
  butter: { name: "Butter", wall: "#f0c546", floor: "#fae4a4" },
  flamingo: { name: "Flamingo", wall: "#ee8aa4", floor: "#f9c6d0" },
  paper: { name: "Paper", wall: "#dcdee4", floor: "#f7f7fa" },
  blackout: { name: "Blackout", wall: "#15161b", floor: "#30323d" },
} as const satisfies Record<string, Backdrop>;

export type BackdropId = keyof typeof BACKDROPS;
export const BACKDROP_IDS = Object.keys(BACKDROPS) as [BackdropId, ...BackdropId[]];
export const DEFAULT_BACKDROP: BackdropId = "iris";

/** Use with the `set` class. */
export function backdropStyle(id: BackdropId) {
  const { wall, floor } = BACKDROPS[id];
  return { "--wall": wall, "--floor": floor } as CSSProperties;
}

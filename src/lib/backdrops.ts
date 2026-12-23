import type { CSSProperties } from "react";

/**
 * Backdrops are modelled on a studio cyclorama: a wall that curves into a lit
 * floor. The same one lights the video and the page around it.
 */
type Backdrop = { name: string; wall: string; floor: string; ink: "dark" | "light" };

export const BACKDROPS = {
  pistachio: { name: "Pistachio", wall: "#a9c486", floor: "#d5e4b8", ink: "dark" },
  butter: { name: "Butter", wall: "#f0c546", floor: "#fae4a4", ink: "dark" },
  flamingo: { name: "Flamingo", wall: "#ee8aa4", floor: "#f9c6d0", ink: "dark" },
  pool: { name: "Pool", wall: "#5ab1d4", floor: "#b2dff0", ink: "dark" },
  paper: { name: "Paper", wall: "#dcdee4", floor: "#f7f7fa", ink: "dark" },
  cobalt: { name: "Cobalt", wall: "#1f3cc2", floor: "#4b6cec", ink: "light" },
  pine: { name: "Pine", wall: "#0f4237", floor: "#2c7262", ink: "light" },
  oxblood: { name: "Oxblood", wall: "#651024", floor: "#9c3046", ink: "light" },
  blackout: { name: "Blackout", wall: "#15161b", floor: "#30323d", ink: "light" },
} as const satisfies Record<string, Backdrop>;

export type BackdropId = keyof typeof BACKDROPS;
export const BACKDROP_IDS = Object.keys(BACKDROPS) as [BackdropId, ...BackdropId[]];
export const DEFAULT_BACKDROP: BackdropId = "pistachio";

/** Spread onto any element; everything inside picks up matching colours. */
export function backdropProps(id: BackdropId) {
  const { wall, floor, ink } = BACKDROPS[id];
  return {
    "data-ink": ink,
    style: { "--wall": wall, "--floor": floor } as CSSProperties,
  };
}

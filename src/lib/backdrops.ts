import type { CSSProperties } from "react";

/**
 * Studio sets sit behind the video, modelled on a cyclorama: a wall that curves
 * into a lit floor. The app around the video always keeps its own theme.
 */
type Backdrop = { name: string; wall: string; floor: string };

export const BACKDROPS = {
  lime: { name: "Lime", wall: "#a6dc48", floor: "#e3f6bf" },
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
export const DEFAULT_BACKDROP: BackdropId = "lime";

/** Use with the `set` class. */
export function backdropStyle(id: BackdropId) {
  const { wall, floor } = BACKDROPS[id];
  return { "--wall": wall, "--floor": floor } as CSSProperties;
}

/**
 * Pictures we paint in code, so they are sharp at any size and add nothing to
 * the download. Colours run from shadow to light. See `render/wallpapers.ts`.
 */
type Wallpaper = { name: string; style: "silk" | "dunes" | "bloom" | "glass"; colors: string[] };

export const WALLPAPERS = {
  "silk-iris": {
    name: "Violet silk",
    style: "silk",
    colors: ["#1d0f52", "#4a27b8", "#7f5cf0", "#c2abff", "#f3e6ff"],
  },
  "silk-ember": {
    name: "Ember silk",
    style: "silk",
    colors: ["#3d0b2f", "#a41e4d", "#f0603f", "#ffb36b", "#ffe9c9"],
  },
  "silk-lagoon": {
    name: "Lagoon silk",
    style: "silk",
    colors: ["#04253f", "#0a5a7f", "#1aa0a8", "#7fdcc6", "#e6fbe9"],
  },
  "silk-rose": {
    name: "Rose silk",
    style: "silk",
    colors: ["#6b1f52", "#c04a86", "#f08fb4", "#ffc9d6", "#fff1ee"],
  },
  "dunes-dusk": {
    name: "Dusk dunes",
    style: "dunes",
    colors: ["#ffd9c7", "#f3a6b4", "#b678d4", "#6b43c8", "#2a1764"],
  },
  "dunes-morning": {
    name: "Morning dunes",
    style: "dunes",
    colors: ["#fdf3dc", "#f9d9a0", "#eeb072", "#cf7d5c", "#7d4150"],
  },
  "dunes-night": {
    name: "Night dunes",
    style: "dunes",
    colors: ["#2b3a78", "#263068", "#1f2556", "#171a42", "#0d0f2b"],
  },
  "dunes-mint": {
    name: "Mint dunes",
    style: "dunes",
    colors: ["#eefbe9", "#c9efcf", "#86d1b4", "#3f9c94", "#17505f"],
  },
  "bloom-orchid": {
    name: "Orchid bloom",
    style: "bloom",
    colors: ["#efe4ff", "#a98bff", "#ff9fd0", "#7d9bff", "#fff0f8"],
  },
  "bloom-citrus": {
    name: "Citrus bloom",
    style: "bloom",
    colors: ["#fff3c9", "#ffc14d", "#ff8a5c", "#c9e07a", "#fffbe8"],
  },
  "bloom-deep": {
    name: "Deep bloom",
    style: "bloom",
    colors: ["#0e0a24", "#4b2ec4", "#b03a9c", "#1b4fb8", "#1a1140"],
  },
  "bloom-sky": {
    name: "Sky bloom",
    style: "bloom",
    colors: ["#e8f4ff", "#7cc4ff", "#b7a6ff", "#8fe8e0", "#ffffff"],
  },
  "glass-violet": {
    name: "Violet glass",
    style: "glass",
    colors: ["#2a1470", "#7650ec", "#d7b8ff", "#ff9fc4", "#5a35cf"],
  },
  "glass-sea": {
    name: "Sea glass",
    style: "glass",
    colors: ["#083a5c", "#1d86b8", "#b8f0e4", "#6fcfd0", "#0f5b86"],
  },
  "glass-ink": {
    name: "Ink glass",
    style: "glass",
    colors: ["#08070d", "#2c2840", "#8d85ad", "#3a3358", "#0f0d18"],
  },
} as const satisfies Record<string, Wallpaper>;

export type WallpaperId = BackdropId | keyof typeof WALLPAPERS;
export const PAINTED_IDS = Object.keys(WALLPAPERS) as (keyof typeof WALLPAPERS)[];
export const WALLPAPER_IDS = [...BACKDROP_IDS, ...PAINTED_IDS] as [WallpaperId, ...WallpaperId[]];

export const isBackdrop = (id: WallpaperId): id is BackdropId => id in BACKDROPS;
export const wallpaperName = (id: WallpaperId) =>
  isBackdrop(id) ? BACKDROPS[id].name : WALLPAPERS[id].name;

export const COLORS = [
  "#6b43e0",
  "#110d1c",
  "#ffffff",
  "#ff4d5e",
  "#ff9d42",
  "#f7d148",
  "#4cc27a",
  "#2fa8c9",
  "#2f6bff",
  "#f58ac0",
];

export const GRADIENTS = [
  { from: "#6b43e0", to: "#ffb3d9", angle: 135 },
  { from: "#2a1764", to: "#a48bff", angle: 160 },
  { from: "#ff7a59", to: "#ffd06b", angle: 135 },
  { from: "#0b5f8a", to: "#8fe3cf", angle: 150 },
  { from: "#e8e1ff", to: "#b7c9ff", angle: 120 },
  { from: "#f35588", to: "#5b2bbf", angle: 145 },
  { from: "#d9f2a5", to: "#4fae8b", angle: 160 },
  { from: "#20222b", to: "#5d6072", angle: 180 },
];

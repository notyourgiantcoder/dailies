import type { CSSProperties } from "react";
import type { Edit, Layout } from "@/lib/recording";

/** Shared by every box on a stage: placed by its centre, gliding when it changes. */
export const BOX = "absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-black";
export const GLIDE =
  "transition-[left,top,width,aspect-ratio,border-radius,opacity] duration-500 ease-[cubic-bezier(0.3,0,0.1,1)]";

type Box = CSSProperties;
export type VideoRatios = { screen: number; camera: number };

const CAMERA_RATIO = { circle: 1, rounded: 1, wide: 16 / 9 };
const HIDDEN: Box = { opacity: 0, pointerEvents: "none" };

/** The largest box of a given shape that fits inside the padding. */
const fit = (ratio: number, padding: number, maxWidth = 100) =>
  `min(${maxWidth - padding * 200}cqw, (100cqh - ${padding * 200}cqw) * ${ratio})`;

/**
 * Where each video sits on the stage, as plain CSS. Units are relative to the
 * stage, so the result looks identical at any size.
 */
export function layoutBoxes(
  layout: Layout,
  { frame, camera }: Edit,
  ratios: VideoRatios,
): { screen: Box; camera: Box } {
  const shadow = `0 ${1.2 * frame.shadow}cqw ${4 * frame.shadow}cqw rgb(0 0 0 / ${0.45 * frame.shadow})`;
  const framed: Box = { borderRadius: `${frame.radius * 100}cqw`, boxShadow: shadow };
  const full = (ratio: number): Box => ({
    ...framed,
    left: "50%",
    top: "50%",
    aspectRatio: ratio,
    width: fit(ratio, frame.padding),
  });

  switch (layout) {
    case "screen":
      return {
        screen: full(ratios.screen),
        camera: { ...bubble(camera, shadow), ...HIDDEN },
      };
    case "camera":
      return { screen: { ...full(ratios.screen), ...HIDDEN }, camera: full(ratios.camera) };
    case "split":
      return {
        screen: {
          ...framed,
          left: "37%",
          top: "50%",
          aspectRatio: ratios.screen,
          width: fit(ratios.screen, frame.padding * 0.8, 74),
        },
        camera: { ...framed, left: "84%", top: "50%", aspectRatio: 3 / 4, width: "23cqw" },
      };
    case "both":
      return { screen: full(ratios.screen), camera: bubble(camera, shadow) };
  }
}

function bubble({ x, y, size, shape }: Edit["camera"], boxShadow: string): Box {
  const corner = { circle: 50, rounded: size * 24, wide: size * 9 }[shape];
  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    width: `${size * 100}cqw`,
    aspectRatio: CAMERA_RATIO[shape],
    borderRadius: `${corner}cqw`,
    boxShadow,
  };
}

/** Keeps the whole bubble on the stage while it is dragged. */
export function cameraLimits({ size, shape }: Edit["camera"]) {
  const halfWidth = size / 2;
  const halfHeight = ((size / CAMERA_RATIO[shape]) * (16 / 9)) / 2;
  return { minX: halfWidth, maxX: 1 - halfWidth, minY: halfHeight, maxY: 1 - halfHeight };
}

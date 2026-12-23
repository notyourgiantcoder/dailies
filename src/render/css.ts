import type { CSSProperties } from "react";
import type { Edit, Layout } from "@/lib/edit";
import { type Box, layoutBoxes, longSide, type Ratios } from "./geometry";

/** The same layout as the renderer, as CSS, for the drawn demos on the landing page. */

// Its own layer, because Chrome can forget the round corners while something inside moves.
export const BOX = "absolute isolate overflow-hidden bg-black will-change-transform";
export const GLIDE =
  "transition-[left,top,width,height,border-radius,opacity] duration-500 ease-[cubic-bezier(0.3,0,0.1,1)]";

const STAGE = { width: 1600, height: 900 };

export function boxStyles(layout: Layout, edit: Edit, ratios: Ratios) {
  const { screen, camera } = layoutBoxes(layout, edit, ratios, STAGE);
  return { screen: toCss(screen, edit.frame.shadow), camera: toCss(camera, edit.camera.shadow) };
}

function toCss(box: Box, shadow: number): CSSProperties {
  const size = (pixels: number) => `${(pixels / longSide(STAGE)) * 100}cqw`;
  return {
    left: `${(box.x / STAGE.width) * 100}%`,
    top: `${(box.y / STAGE.height) * 100}%`,
    width: `${(box.width / STAGE.width) * 100}%`,
    height: `${(box.height / STAGE.height) * 100}%`,
    borderRadius: size(box.radius),
    boxShadow: `0 ${1.2 * shadow}cqw ${4 * shadow}cqw rgb(10 4 30 / ${0.45 * shadow})`,
    opacity: box.opacity,
    pointerEvents: box.opacity > 0 ? undefined : "none",
  };
}

import { ASPECTS, type Crop, type Edit, type Layout } from "@/lib/edit";
import { clamp, type ZoomFrame } from "@/lib/timeline";

/** Where everything sits on the stage. Pure numbers, in the stage's own pixels. */

export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Box = Rect & { radius: number; opacity: number };
export type Boxes = {
  /** The framed screen, including its window bar. */
  screen: Box;
  camera: Box;
  /** Height of the window bar at the top of the screen. */
  bar: number;
};
/** Width divided by height, after cropping. */
export type Ratios = { screen: number; camera: number };

const CAMERA_RATIO = { circle: 1, rounded: 1, wide: 16 / 9 };
const BAR_HEIGHT = 0.026;
const SPLIT = { cameraWidth: 0.23, cameraRatio: 3 / 4 };

export const longSide = ({ width, height }: Size) => Math.max(width, height);

/** The stage's shape. "Auto" hugs the picture, leaving the same space on every side. */
export function stageRatio(edit: Edit, pictureRatio: number) {
  const fixed = ASPECTS[edit.aspect];
  if (fixed) return fixed;
  const space = edit.frame.padding * 2;
  const bar = barHeight(edit, 1);
  if (pictureRatio >= 1) {
    const width = 1 - space;
    return 1 / Math.min(1, width / pictureRatio + bar + space);
  }
  return (1 - space - bar) * pictureRatio + space;
}

const barHeight = (edit: Edit, unit: number) =>
  edit.frame.window === "none" ? 0 : BAR_HEIGHT * unit;

export function layoutBoxes(layout: Layout, edit: Edit, ratios: Ratios, stage: Size): Boxes {
  const { frame, camera } = edit;
  const unit = longSide(stage);
  const gap = frame.padding * unit;
  const bar = barHeight(edit, unit);
  const radius = frame.radius * unit;
  const inside = inset({ x: 0, y: 0, ...stage }, gap);

  const framed = (ratio: number, area: Rect, top = 0): Box => ({
    ...fit(ratio, area, top),
    radius,
    opacity: 1,
  });
  const screen = framed(ratios.screen, inside, bar);
  const bubble = bubbleBox(camera, stage);

  switch (layout) {
    case "both":
      return { screen, camera: bubble, bar };
    case "screen":
      return { screen, camera: { ...bubble, opacity: 0 }, bar };
    case "camera":
      return {
        screen: { ...screen, opacity: 0 },
        camera: framed(ratios.camera, inside),
        bar,
      };
    case "split": {
      const between = Math.max(gap * 0.6, unit * 0.02);
      if (stage.height > stage.width) {
        const top = fit(ratios.screen, inside, bar);
        const below = inside.height - top.height - between;
        const height = Math.min(below, inside.width);
        const y = inside.y + (inside.height - top.height - between - height) / 2;
        return {
          screen: { ...top, y, radius, opacity: 1 },
          camera: {
            x: inside.x,
            y: y + top.height + between,
            width: inside.width,
            height,
            radius,
            opacity: 1,
          },
          bar,
        };
      }
      const cameraWidth = inside.width * SPLIT.cameraWidth;
      const area = { ...inside, width: inside.width - cameraWidth - between };
      const left = framed(ratios.screen, area, bar);
      const height = Math.min(inside.height, cameraWidth / SPLIT.cameraRatio);
      return {
        screen: left,
        camera: {
          x: inside.x + inside.width - cameraWidth,
          y: (stage.height - height) / 2,
          width: cameraWidth,
          height,
          radius,
          opacity: 1,
        },
        bar,
      };
    }
  }
}

function bubbleBox({ x, y, size, shape }: Edit["camera"], stage: Size): Box {
  const width = size * longSide(stage);
  const height = width / CAMERA_RATIO[shape];
  const radius = { circle: width / 2, rounded: width * 0.24, wide: width * 0.09 }[shape];
  return {
    x: x * stage.width - width / 2,
    y: y * stage.height - height / 2,
    width,
    height,
    radius,
    opacity: 1,
  };
}

/** Keeps the whole bubble on the stage while it is dragged. */
export function cameraLimits(camera: Edit["camera"], stage: Size) {
  const { width, height } = bubbleBox(camera, stage);
  const halfWidth = Math.min(0.5, width / 2 / stage.width);
  const halfHeight = Math.min(0.5, height / 2 / stage.height);
  return { minX: halfWidth, maxX: 1 - halfWidth, minY: halfHeight, maxY: 1 - halfHeight };
}

/** The largest box of a shape that fits an area, with a bar on top of it. */
function fit(ratio: number, area: Rect, bar: number): Rect {
  const width = Math.max(1, Math.min(area.width, (area.height - bar) * ratio));
  const height = width / ratio + bar;
  return {
    x: area.x + (area.width - width) / 2,
    y: area.y + (area.height - height) / 2,
    width,
    height,
  };
}

const inset = ({ x, y, width, height }: Rect, by: number): Rect => ({
  x: x + by,
  y: y + by,
  width: Math.max(1, width - by * 2),
  height: Math.max(1, height - by * 2),
});

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mixBox = (a: Box, b: Box, t: number): Box => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  width: lerp(a.width, b.width, t),
  height: lerp(a.height, b.height, t),
  radius: lerp(a.radius, b.radius, t),
  opacity: lerp(a.opacity, b.opacity, t),
});

export function mixBoxes(a: Boxes, b: Boxes, t: number): Boxes {
  if (t >= 1) return b;
  return {
    screen: mixBox(a.screen, b.screen, t),
    camera: mixBox(a.camera, b.camera, t),
    bar: lerp(a.bar, b.bar, t),
  };
}

/** The part of a framed box that shows the picture, below its window bar. */
export const below = (box: Rect, bar: number): Rect => ({
  ...box,
  y: box.y + bar,
  height: box.height - bar,
});

/** The middle of a picture, cut to fill a shape without stretching. */
export function coverCrop(pictureRatio: number, boxRatio: number): Crop {
  const width = Math.min(1, boxRatio / pictureRatio);
  const height = Math.min(1, pictureRatio / boxRatio);
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}

/**
 * Where the whole, uncropped picture would be if nothing clipped it. Drawing
 * and marks both use this, so they can't drift apart.
 */
export function pictureRect(view: Rect, crop: Crop, { scale, x, y }: ZoomFrame): Rect {
  // Centres the focal point, stopping where the picture's edge would show.
  const shift = (focus: number) => clamp(0.5 - focus * scale, 1 - scale, 0);
  const width = (view.width * scale) / crop.width;
  const height = (view.height * scale) / crop.height;
  return {
    x: view.x + shift(x) * view.width - crop.x * width,
    y: view.y + shift(y) * view.height - crop.y * height,
    width,
    height,
  };
}

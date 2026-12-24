import { ASPECTS, type Crop, type Edit, type Layout } from "@/lib/edit";
import { clamp, type ZoomFrame } from "@/lib/timeline";
import { type CameraShape, SHAPE_RADIUS, SHAPE_RATIO } from "./shapes";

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
  /**
   * How the camera is cut: a bubble shape, "cutout" for the speaker with their background
   * taken away, or null for a plain rounded box.
   */
  cut: CameraShape | "cutout" | null;
};
/** Width divided by height, after cropping. */
export type Ratios = { screen: number; camera: number };

const BAR_HEIGHT = 0.026;
const SPLIT = { cameraWidth: 0.23, cameraRatio: 3 / 4 };
/** The speaker in a cut-out: a portrait slice of the camera, standing on the bottom edge. */
const CUTOUT = { ratio: 3 / 4, height: 0.88, overlap: 0.42 };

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

  const cut = camera.shape;
  switch (layout) {
    case "both":
      return { screen, camera: bubble, bar, cut };
    case "screen":
      return { screen, camera: { ...bubble, opacity: 0 }, bar, cut };
    case "camera":
      return {
        screen: { ...screen, opacity: 0 },
        camera: framed(ratios.camera, inside),
        bar,
        cut: null,
      };
    case "cutout-left":
    case "cutout-right": {
      const isLeft = layout === "cutout-left";
      if (stage.height > stage.width) {
        // Tall stages: the screen on top, the speaker below it, to one side.
        const top = framed(ratios.screen, { ...inside, height: inside.height * 0.6 }, bar);
        const height = stage.height * 0.5;
        const width = height * CUTOUT.ratio;
        return {
          screen: top,
          camera: {
            x: isLeft ? inside.x : inside.x + inside.width - width,
            y: stage.height - height,
            width,
            height,
            radius: 0,
            opacity: 1,
          },
          bar,
          cut: "cutout",
        };
      }
      const height = stage.height * CUTOUT.height;
      const width = Math.min(height * CUTOUT.ratio, stage.width * 0.42);
      // The speaker stands half over the screen's edge, like a presenter beside a slide.
      const reserve = width * (1 - CUTOUT.overlap);
      const area = {
        ...inside,
        x: isLeft ? inside.x + reserve : inside.x,
        width: inside.width - reserve,
      };
      return {
        screen: framed(ratios.screen, area, bar),
        camera: {
          x: isLeft
            ? Math.max(0, inside.x - gap * 0.4)
            : stage.width - width - Math.max(0, gap * 0.6),
          y: stage.height - height,
          width,
          height,
          radius: 0,
          opacity: 1,
        },
        bar,
        cut: "cutout",
      };
    }
    case "split": {
      const between = Math.max(gap * 0.6, unit * 0.02);
      if (stage.height > stage.width) {
        const top = fit(ratios.screen, inside, bar);
        const below = inside.height - top.height - between;
        const height = Math.min(below, inside.width);
        const y = inside.y + (inside.height - top.height - between - height) / 2;
        return {
          cut: null,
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
        cut: null,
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
  // Tall shapes keep the same area as a circle of this size, so none looks oversized.
  const ratio = SHAPE_RATIO[shape];
  const width = size * longSide(stage) * (ratio < 1 ? Math.sqrt(ratio) : 1);
  const height = width / ratio;
  const radius = (SHAPE_RADIUS[shape] ?? 0) * width;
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
    cut: t < 0.5 ? a.cut : b.cut,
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

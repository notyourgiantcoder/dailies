import { BLIMP } from "@/lib/blimp";
import type { Rect } from "./geometry";

/**
 * The shapes a camera bubble can take. The first three are the usual ones; the rest are
 * Blimp's own, down to a bubble shaped like the blimp itself.
 */
export const CAMERA_SHAPES = [
  "circle",
  "rounded",
  "wide",
  "squircle",
  "portrait",
  "arch",
  "hexagon",
  "diamond",
  "blob",
  "blimp",
] as const;
export type CameraShape = (typeof CAMERA_SHAPES)[number];

/** Width divided by height of each shape's box. */
export const SHAPE_RATIO: Record<CameraShape, number> = {
  circle: 1,
  rounded: 1,
  wide: 16 / 9,
  squircle: 1,
  portrait: 3 / 4,
  arch: 4 / 5,
  hexagon: 2 / Math.sqrt(3),
  diamond: 1,
  blob: 1,
  blimp: 56.4 / 43.1,
};

/** Corner rounding of the shapes that are plain rounded boxes, as a share of the width. */
export const SHAPE_RADIUS: Partial<Record<CameraShape, number>> = {
  circle: 0.5,
  rounded: 0.24,
  wide: 0.09,
  portrait: 0.2,
};

export const isPlainBox = (shape: CameraShape) => shape in SHAPE_RADIUS;

type Point = [number, number];
const f = (value: number) => +value.toFixed(2);

/** A closed path through `points` whose corners are rounded by `radius`. */
function roundedPolygon(points: Point[], radius: number) {
  const parts: string[] = [];
  points.forEach((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    const after = points[(index + 1) % points.length];
    const toward = (to: Point): Point => {
      const length = Math.hypot(to[0] - point[0], to[1] - point[1]);
      const share = Math.min(0.5, radius / length);
      return [point[0] + (to[0] - point[0]) * share, point[1] + (to[1] - point[1]) * share];
    };
    const start = toward(before);
    const end = toward(after);
    parts.push(
      `${index === 0 ? "M" : "L"}${f(start[0])} ${f(start[1])}Q${f(point[0])} ${f(point[1])} ${f(end[0])} ${f(end[1])}`,
    );
  });
  return `${parts.join("")}Z`;
}

/** A smooth closed curve through `points`, using their midpoints as anchors. */
function smoothLoop(points: Point[]) {
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const first = mid(points.at(-1)!, points[0]);
  let d = `M${f(first[0])} ${f(first[1])}`;
  points.forEach((point, index) => {
    const end = mid(point, points[(index + 1) % points.length]);
    d += `Q${f(point[0])} ${f(point[1])} ${f(end[0])} ${f(end[1])}`;
  });
  return `${d}Z`;
}

function roundedRect({ x, y, width, height }: Rect, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  return (
    `M${f(x + r)} ${f(y)}H${f(x + width - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + width)} ${f(y + r)}` +
    `V${f(y + height - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + width - r)} ${f(y + height)}` +
    `H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + height - r)}` +
    `V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`
  );
}

/**
 * The outline of a shape filling `box`, as SVG path data. `seconds` moves the blob, which drifts
 * gently while the video plays. The blimp has no path here: see `shapePath`.
 */
export function shapeOutline(shape: CameraShape, box: Rect, seconds = 0): string {
  const { x, y, width: w, height: h } = box;
  const radius = SHAPE_RADIUS[shape];
  if (radius !== undefined) return roundedRect(box, radius * w);
  switch (shape) {
    case "squircle": {
      const points: Point[] = [];
      for (let i = 0; i < 72; i++) {
        const angle = (i / 72) * Math.PI * 2;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        points.push([
          x + w / 2 + (w / 2) * Math.sign(c) * Math.abs(c) ** 0.5,
          y + h / 2 + (h / 2) * Math.sign(s) * Math.abs(s) ** 0.5,
        ]);
      }
      return `M${points.map(([px, py]) => `${f(px)} ${f(py)}`).join("L")}Z`;
    }
    case "arch": {
      const r = w / 2;
      const foot = w * 0.08;
      return (
        `M${f(x)} ${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}` +
        `V${f(y + h - foot)}A${f(foot)} ${f(foot)} 0 0 1 ${f(x + w - foot)} ${f(y + h)}` +
        `H${f(x + foot)}A${f(foot)} ${f(foot)} 0 0 1 ${f(x)} ${f(y + h - foot)}Z`
      );
    }
    case "hexagon":
      return roundedPolygon(
        [
          [x + w * 0.25, y],
          [x + w * 0.75, y],
          [x + w, y + h / 2],
          [x + w * 0.75, y + h],
          [x + w * 0.25, y + h],
          [x, y + h / 2],
        ],
        w * 0.07,
      );
    case "diamond":
      return roundedPolygon(
        [
          [x + w / 2, y],
          [x + w, y + h / 2],
          [x + w / 2, y + h],
          [x, y + h / 2],
        ],
        w * 0.1,
      );
    case "blob": {
      const points: Point[] = [];
      const t = seconds;
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        const swell =
          1 +
          0.055 * Math.sin(3 * angle + 1.1 * t) +
          0.035 * Math.sin(5 * angle - 0.8 * t + 1) +
          0.025 * Math.sin(2 * angle + 0.6 * t + 2);
        const r = 0.465 * swell;
        points.push([x + w / 2 + Math.cos(angle) * r * w, y + h / 2 + Math.sin(angle) * r * h]);
      }
      return smoothLoop(points);
    }
    default:
      return roundedRect(box, 0);
  }
}

/** Where the logo's drawing sits inside a blimp-shaped box. */
const BLIMP_BOX = { x: 0.2, y: 0.2, width: 56.4, height: 43.1 };
const blimpMatrix = ({ x, y, width, height }: Rect) => {
  const scaleX = width / BLIMP_BOX.width;
  const scaleY = height / BLIMP_BOX.height;
  return new DOMMatrix([scaleX, 0, 0, scaleY, x - BLIMP_BOX.x * scaleX, y - BLIMP_BOX.y * scaleY]);
};

/** The shape as a canvas path. The blimp clips to its envelope; its fins are drawn on top. */
export function shapePath(shape: CameraShape, box: Rect, seconds = 0): Path2D {
  if (shape !== "blimp") return new Path2D(shapeOutline(shape, box, seconds));
  const path = new Path2D();
  path.addPath(new Path2D(BLIMP.body), blimpMatrix(box));
  return path;
}

/** The blimp's fins and gondola, drawn behind the camera so the bubble reads as the logo. */
export function drawShapeDecor(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  shape: CameraShape,
  box: Rect,
) {
  if (shape !== "blimp") return;
  const matrix = blimpMatrix(box);
  const fins = new Path2D();
  fins.addPath(new Path2D(BLIMP.fins), matrix);
  const { x, y, width, height, rx } = BLIMP.gondola;
  const gondola = new Path2D();
  const scaled = matrix.transformPoint({ x, y });
  const scale = matrix.a;
  gondola.roundRect(scaled.x, scaled.y, width * scale, height * matrix.d, rx * scale);
  ctx.save();
  ctx.fillStyle = "#2a2c33";
  ctx.fill(fins);
  ctx.fill(gondola);
  ctx.restore();
}

/** SVG for the shape picker. */
export function shapeIconPath(shape: CameraShape, size = 24): { d: string; extra?: string[] } {
  if (shape === "blimp") {
    return { d: BLIMP.body, extra: [BLIMP.fins] };
  }
  const ratio = SHAPE_RATIO[shape];
  const width = ratio >= 1 ? size * 0.84 : size * 0.84 * ratio;
  const height = width / ratio;
  return {
    d: shapeOutline(
      shape,
      { x: (size - width) / 2, y: (size - height) / 2, width, height },
      shape === "blob" ? 0.6 : 0,
    ),
  };
}

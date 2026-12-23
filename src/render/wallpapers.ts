import { BACKDROPS, isBackdrop, type WallpaperId, WALLPAPERS } from "@/lib/backdrops";

/** Any 2D context: on the page, in a worker or in an export. */
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function paintWallpaper(ctx: Ctx, id: WallpaperId, width: number, height: number) {
  if (isBackdrop(id)) return paintSet(ctx, BACKDROPS[id], width, height);
  const { style, colors } = WALLPAPERS[id];
  PAINTERS[style](ctx, colors, width, height);
}

const PAINTERS = { silk: paintSilk, dunes: paintDunes, bloom: paintBloom, glass: paintGlass };

/** The same picture as the `set` class in CSS. */
function paintSet(
  ctx: Ctx,
  { wall, floor }: { wall: string; floor: string },
  width: number,
  height: number,
) {
  const cove = ctx.createLinearGradient(0, 0, 0, height);
  cove.addColorStop(0, wall);
  cove.addColorStop(0.58, wall);
  cove.addColorStop(0.7, mix(wall, floor, 0.5));
  cove.addColorStop(0.82, floor);
  ctx.fillStyle = cove;
  ctx.fillRect(0, 0, width, height);
  glow(ctx, floor, 0.6, width / 2, height * 0.12, width * 0.85, height * 0.6);
}

/** Overlapping sheets, each lit along the edge that folds over the last. */
function paintSilk(ctx: Ctx, colors: readonly string[], width: number, height: number) {
  ctx.fillStyle = blend(colors, 0.3);
  ctx.fillRect(0, 0, width, height);
  const folds = 9;
  for (let i = 0; i < folds; i++) {
    const t = i / (folds - 1);
    const x = width * (-0.25 + t * 1.15);
    const sway = Math.sin(i * 1.7) * 0.09;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.42, -height * 0.1);
    ctx.bezierCurveTo(
      x + width * (0.02 + sway),
      height * 0.28,
      x + width * (0.5 - sway),
      height * 0.62,
      x + width * 0.04,
      height * 1.1,
    );
    ctx.lineTo(width * 1.6, height * 1.1);
    ctx.lineTo(width * 1.6, -height * 0.1);
    ctx.closePath();
    const sheet = ctx.createLinearGradient(x, height * 0.2, x + width * 0.55, height * 0.75);
    const lift = 0.5 + 0.5 * Math.sin(i * 2.3 + 0.6);
    sheet.addColorStop(0, blend(colors, 0.62 + 0.38 * lift));
    sheet.addColorStop(0.16, blend(colors, 0.42 + 0.22 * lift));
    sheet.addColorStop(0.55, blend(colors, 0.1 + 0.2 * lift));
    sheet.addColorStop(1, blend(colors, 0.34 + 0.2 * lift));
    ctx.save();
    ctx.shadowColor = alpha(colors[0], 0.55);
    ctx.shadowBlur = width * 0.05;
    ctx.shadowOffsetX = -width * 0.012;
    ctx.fillStyle = sheet;
    ctx.fill();
    ctx.restore();
  }
}

/** Ridges that darken towards you, under a low sun. */
function paintDunes(ctx: Ctx, colors: readonly string[], width: number, height: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.6);
  sky.addColorStop(0, colors[1]);
  sky.addColorStop(1, colors[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  glow(ctx, "#ffffff", 0.22, width * 0.68, height * 0.2, width * 0.5, height * 0.34);

  const ridges = 6;
  for (let i = 0; i < ridges; i++) {
    const t = i / (ridges - 1);
    const base = height * (0.4 + 0.42 * t);
    const ridgeAt = (x: number) =>
      base -
      height * (0.1 + 0.05 * t) * Math.sin(x * (2.6 + i * 0.35) + i * 2.1) -
      height * 0.035 * Math.sin(x * 6.2 + i * 4.7);
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let step = 0; step <= 80; step++) ctx.lineTo((width * step) / 80, ridgeAt(step / 80));
    ctx.lineTo(width, height);
    ctx.closePath();
    const slope = ctx.createLinearGradient(0, base - height * 0.14, 0, base + height * 0.34);
    slope.addColorStop(0, blend(colors, 0.18 + 0.62 * t));
    slope.addColorStop(1, blend(colors, 0.42 + 0.58 * t));
    ctx.fillStyle = slope;
    ctx.fill();
  }
}

const BLOOMS = [
  { color: 1, x: 0.14, y: 0.2, size: 0.62 },
  { color: 2, x: 0.86, y: 0.16, size: 0.56 },
  { color: 3, x: 0.8, y: 0.92, size: 0.64 },
  { color: 4, x: 0.46, y: 0.52, size: 0.42 },
  { color: 1, x: 0.12, y: 0.98, size: 0.5 },
  { color: 2, x: 0.4, y: 0.04, size: 0.34 },
];

/** Soft pools of colour running into each other. */
function paintBloom(ctx: Ctx, colors: readonly string[], width: number, height: number) {
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, width, height);
  const reach = Math.max(width, height);
  for (const { color, x, y, size } of BLOOMS) {
    glow(ctx, colors[color], 0.92, width * x, height * y, reach * size, reach * size * 0.8);
  }
}

/** A colour wash seen through ribbed glass. */
function paintGlass(ctx: Ctx, colors: readonly string[], width: number, height: number) {
  const wash = ctx.createLinearGradient(0, 0, width, height);
  colors.forEach((color, index) => wash.addColorStop(index / (colors.length - 1), color));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  const ribs = Math.round((width / Math.max(width, height)) * 26);
  const rib = width / ribs;
  for (let i = 0; i < ribs; i++) {
    // Each rib is a lens: it shows the wash from a little further along.
    const from = 0.15 + (i / ribs) * 1.3 + 0.05 * Math.sin(i * 0.9);
    const strip = ctx.createLinearGradient(0, -height * 0.2, 0, height * 1.2);
    for (let stop = 0; stop <= 4; stop++) {
      strip.addColorStop(stop / 4, blend(colors, wave(from + stop * 0.17)));
    }
    ctx.fillStyle = strip;
    ctx.fillRect(i * rib, 0, rib + 1, height);
    const curve = ctx.createLinearGradient(i * rib, 0, (i + 1) * rib, 0);
    curve.addColorStop(0, "rgb(255 255 255 / 0.28)");
    curve.addColorStop(0.18, "rgb(255 255 255 / 0.04)");
    curve.addColorStop(0.75, "rgb(0 0 0 / 0.02)");
    curve.addColorStop(1, "rgb(0 0 0 / 0.26)");
    ctx.fillStyle = curve;
    ctx.fillRect(i * rib, 0, rib + 1, height);
  }
}

/** An ellipse of colour that fades to nothing at its edge. */
function glow(
  ctx: Ctx,
  color: string,
  strength: number,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  // Eased steps: a straight fade leaves a visible ring where it ends.
  for (const [at, left] of [
    [0, 1],
    [0.25, 0.84],
    [0.5, 0.5],
    [0.75, 0.16],
    [1, 0],
  ]) {
    light.addColorStop(at, alpha(color, strength * left));
  }
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const alpha = (hex: string, value: number) => `rgb(${channels(hex).join(" ")} / ${value})`;

function mix(a: string, b: string, t: number) {
  const [from, to] = [channels(a), channels(b)];
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * t)).join(" ")})`;
}

/** The colour part of the way along a list of colours. */
function blend(colors: readonly string[], at: number) {
  const place = Math.min(Math.max(at, 0), 1) * (colors.length - 1);
  const index = Math.min(Math.floor(place), colors.length - 2);
  return mix(colors[index], colors[index + 1], place - index);
}

/** Folds any number back and forth between 0 and 1. */
const wave = (value: number) => 1 - Math.abs((value % 2) - 1);

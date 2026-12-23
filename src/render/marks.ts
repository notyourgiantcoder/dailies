import type { Mark, MarkType } from "@/lib/edit";
import { obscure } from "./blur";
import { longSide, type Rect } from "./geometry";
import type { Ctx } from "./wallpapers";

/** Marks are drawn in two passes: these change the picture, the rest sit on top of everything. */
const PICTURE_MARKS: MarkType[] = ["blur", "pixelate", "spotlight"];
export const changesPicture = (type: MarkType) => PICTURE_MARKS.includes(type);
/** Marks that hide something never fade, or it would show for a moment. */
export const hidesPicture = (type: MarkType) => type === "blur" || type === "pixelate";

const FONT = '"Instrument Sans Variable", system-ui, sans-serif';
const LINE_HEIGHT = 1.25;
const LABEL_PADDING = 0.45;

/** Turns a mark's fractions into pixels. Arrows keep their direction. */
export const placeMark = (mark: Mark, picture: Rect): Rect => ({
  x: picture.x + mark.x * picture.width,
  y: picture.y + mark.y * picture.height,
  width: mark.width * picture.width,
  height: mark.height * picture.height,
});

/** The same area with positive sides. */
export const upright = ({ x, y, width, height }: Rect): Rect => ({
  x: Math.min(x, x + width),
  y: Math.min(y, y + height),
  width: Math.abs(width),
  height: Math.abs(height),
});

const lineWidth = (mark: Mark, picture: Rect) =>
  (0.0018 + 0.0072 * mark.strength) * longSide(picture);

function setFont(ctx: Ctx, size: number) {
  ctx.font = `650 ${size}px ${FONT}`;
  ctx.textBaseline = "middle";
}

/** Text is as wide as its words, so its box has to be measured. Height sets the size. */
export function textBox(ctx: Ctx, mark: Mark, picture: Rect) {
  const lines = (mark.text || " ").split("\n");
  const size = (Math.abs(mark.height) * picture.height) / LINE_HEIGHT;
  setFont(ctx, size);
  const pad = mark.isFilled ? size * LABEL_PADDING : 0;
  const { x, y } = placeMark(mark, picture);
  const box = {
    x: x - pad,
    y: y - pad * 0.5,
    width: Math.max(...lines.map((line) => ctx.measureText(line).width)) + pad * 2,
    height: lines.length * size * LINE_HEIGHT + pad,
  };
  return { box, lines, size, pad };
}

/** Blurs and pixelates, then darkens around the spotlights. `view` is what can be seen. */
export function drawPictureMarks(ctx: Ctx, marks: Mark[], picture: Rect, view: Rect) {
  for (const mark of marks) {
    if (mark.type !== "blur" && mark.type !== "pixelate") continue;
    const area = overlap(upright(placeMark(mark, picture)), view);
    if (!area) continue;
    const cell = Math.max(3, (0.006 + 0.03 * mark.strength) * longSide(picture));
    obscure(ctx, area, cell, mark.type);
  }

  const lights = marks.filter((mark) => mark.type === "spotlight");
  if (lights.length === 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.width, view.height);
  for (const mark of lights) {
    const { x, y, width, height } = upright(placeMark(mark, picture));
    ctx.roundRect(x, y, width, height, longSide(picture) * 0.008);
  }
  ctx.fillStyle = `rgb(10 6 24 / ${0.25 + 0.65 * Math.max(...lights.map((m) => m.strength))})`;
  ctx.fill("evenodd");
  ctx.restore();
}

/** Arrows, shapes and words. These may reach past the picture, onto the background. */
export function drawMark(ctx: Ctx, mark: Mark, picture: Rect, opacity: number) {
  if (opacity <= 0 || changesPicture(mark.type)) return;
  const area = placeMark(mark, picture);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = ctx.fillStyle = mark.color;
  ctx.lineWidth = lineWidth(mark, picture);
  ctx.lineJoin = ctx.lineCap = "round";

  if (mark.type === "text") {
    const { box, lines, size, pad } = textBox(ctx, mark, picture);
    if (mark.isFilled) {
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.width, box.height, size * 0.4);
      ctx.fill();
      ctx.fillStyle = isLight(mark.color) ? "#110d1c" : "#ffffff";
    }
    lines.forEach((line, index) => {
      ctx.fillText(line, box.x + pad, box.y + pad * 0.5 + (index + 0.5) * size * LINE_HEIGHT);
    });
  } else if (mark.type === "arrow") {
    drawArrow(ctx, area);
  } else if (mark.type === "line") {
    ctx.beginPath();
    ctx.moveTo(area.x, area.y);
    ctx.lineTo(area.x + area.width, area.y + area.height);
    ctx.stroke();
  } else if (mark.type === "pen" || mark.type === "highlighter") {
    drawPath(ctx, mark, area);
  } else if (mark.type === "step") {
    drawStep(ctx, mark, area, picture);
  } else {
    const { x, y, width, height } = upright(area);
    ctx.beginPath();
    if (mark.type === "ellipse") {
      ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(x, y, width, height, Math.min(width, height, ctx.lineWidth * 5) / 2);
    }
    if (mark.isFilled) ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();
}

/** A pen line, or a highlighter's broad see-through stroke, smoothed between the points. */
function drawPath(ctx: Ctx, mark: Mark, area: Rect) {
  const points = (mark.points ?? []).map(([px, py]) => ({
    x: area.x + px * area.width,
    y: area.y + py * area.height,
  }));
  if (points.length === 0) return;
  if (mark.type === "highlighter") {
    // Multiplied in, like ink on paper: dark text under it stays dark.
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth *= 3.4;
    ctx.lineCap = "butt";
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 1) ctx.lineTo(points[0].x + 0.01, points[0].y);
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index];
    const next = points[index + 1];
    ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
  }
  if (points.length > 1) ctx.lineTo(points.at(-1)!.x, points.at(-1)!.y);
  ctx.stroke();
}

/** A numbered circle, for "do this first, then this". Its height sets the size. */
function drawStep(ctx: Ctx, mark: Mark, area: Rect, picture: Rect) {
  const size = Math.abs(mark.height) * picture.height;
  const { x, y, width, height } = upright(area);
  const [cx, cy] = [x + width / 2, y + height / 2];
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.shadowColor = "rgb(17 13 28 / 0.28)";
  ctx.shadowBlur = size * 0.18;
  ctx.shadowOffsetY = size * 0.05;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = size * 0.07;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  const label = mark.text.trim() || "1";
  setFont(ctx, size * (label.length > 2 ? 0.36 : label.length > 1 ? 0.44 : 0.52));
  ctx.textAlign = "center";
  ctx.fillStyle = isLight(mark.color) ? "#110d1c" : "#ffffff";
  ctx.fillText(label, cx, cy + size * 0.02);
}

/** One solid shape that swells towards its head, so it reads at any size. */
function drawArrow(ctx: Ctx, { x, y, width, height }: Rect) {
  const length = Math.hypot(width, height);
  const line = ctx.lineWidth;
  const head = Math.min(length * 0.6, line * 4.6);
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(height, width));
  ctx.lineWidth = line * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, -line * 0.18);
  ctx.lineTo(length - head * 0.8, -line * 0.55);
  ctx.lineTo(length - head, -head * 0.52);
  ctx.lineTo(length, 0);
  ctx.lineTo(length - head, head * 0.52);
  ctx.lineTo(length - head * 0.8, line * 0.55);
  ctx.lineTo(0, line * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function overlap(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x;
  const height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width >= 1 && height >= 1 ? { x, y, width, height } : null;
}

function isLight(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 160;
}

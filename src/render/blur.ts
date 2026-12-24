import type { Rect, Size } from "./geometry";
import type { Ctx } from "./wallpapers";

export function newCanvas({ width, height }: Size, options?: CanvasRenderingContext2DSettings) {
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(width)),
    Math.max(1, Math.round(height)),
  );
  return { canvas, ctx: canvas.getContext("2d", options)! };
}

/**
 * Blurs or pixelates part of a canvas by shrinking it until the detail is gone,
 * then stretching it back. Works in every browser, unlike canvas filters, and
 * there is nothing left in the pixels to recover.
 */
export function obscure(ctx: Ctx, area: Rect, cell: number, style: "blur" | "pixelate") {
  const source = style === "blur" ? blurredCopy(ctx, area, cell) : tinyCopy(ctx, area, cell);
  ctx.save();
  if (style === "blur") ctx.imageSmoothingQuality = "high";
  else ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, area.x, area.y, area.width, area.height);
  ctx.restore();
}

/** Part of a canvas, small and out of focus, to stretch over the place it came from. */
export function blurredCopy(ctx: Ctx, area: Rect, cell: number) {
  const tiny = tinyCopy(ctx, area, cell);
  // Two smooth steps hide the grid that one big stretch would show.
  const middle = newCanvas({ width: tiny.width * 3, height: tiny.height * 3 });
  middle.ctx.imageSmoothingQuality = "high";
  middle.ctx.drawImage(tiny, 0, 0, middle.canvas.width, middle.canvas.height);
  return middle.canvas;
}

function tinyCopy(ctx: Ctx, area: Rect, cell: number) {
  const tiny = newCanvas({ width: area.width / cell, height: area.height / cell });
  tiny.ctx.imageSmoothingQuality = "high";
  copy(ctx, area, tiny);
  return tiny.canvas;
}

/** Halves the size each time, because one big jump skips most of the pixels. */
function copy(from: Ctx, area: Rect, to: ReturnType<typeof newCanvas>) {
  const target = to.canvas;
  let current = newCanvas(area);
  current.ctx.drawImage(from.canvas, -Math.round(area.x), -Math.round(area.y));
  while (current.canvas.width > target.width * 2 && current.canvas.height > target.height * 2) {
    const next = newCanvas({ width: current.canvas.width / 2, height: current.canvas.height / 2 });
    next.ctx.drawImage(current.canvas, 0, 0, next.canvas.width, next.canvas.height);
    current = next;
  }
  to.ctx.drawImage(current.canvas, 0, 0, target.width, target.height);
}

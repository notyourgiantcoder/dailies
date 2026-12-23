import type { Background } from "@/lib/edit";
import { newCanvas, obscure } from "./blur";
import { longSide, type Size } from "./geometry";
import { type Ctx, paintWallpaper } from "./wallpapers";

export type Picture = { image: CanvasImageSource; width: number; height: number };

const STRONGEST_BLUR = 0.06;

export function paintBackground(
  ctx: Ctx,
  background: Background,
  size: Size,
  blur = 0,
  own?: Picture,
) {
  const { width, height } = size;
  switch (background.type) {
    case "wallpaper":
      paintWallpaper(ctx, background.id, width, height);
      break;
    case "color":
      ctx.fillStyle = background.color;
      ctx.fillRect(0, 0, width, height);
      break;
    case "gradient": {
      // Reaches corner to corner whatever the angle, as CSS gradients do.
      const angle = ((background.angle - 90) * Math.PI) / 180;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const reach = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
      const [x, y] = [width / 2, height / 2];
      const fill = ctx.createLinearGradient(
        x - dx * reach,
        y - dy * reach,
        x + dx * reach,
        y + dy * reach,
      );
      fill.addColorStop(0, background.from);
      fill.addColorStop(1, background.to);
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case "image":
      ctx.fillStyle = "#e4dcfa";
      ctx.fillRect(0, 0, width, height);
      if (own) {
        const scale = Math.max(width / own.width, height / own.height);
        const [w, h] = [own.width * scale, own.height * scale];
        ctx.drawImage(own.image, (width - w) / 2, (height - h) / 2, w, h);
      }
  }
  if (blur > 0) {
    const cell = Math.max(1.01, blur * STRONGEST_BLUR * longSide(size));
    obscure(ctx, { x: 0, y: 0, width, height }, cell, "blur");
  }
}

/** Remembers the last background, which is far slower to paint than to copy. */
export function createBackgroundCache() {
  let key = "";
  let canvas: OffscreenCanvas | null = null;
  return (background: Background, size: Size, blur: number, own?: Picture) => {
    const wanted = JSON.stringify([background, size, blur, Boolean(own)]);
    if (!canvas || wanted !== key) {
      const fresh = newCanvas(size);
      paintBackground(fresh.ctx, background, size, blur, own);
      canvas = fresh.canvas;
      key = wanted;
    }
    return canvas;
  };
}

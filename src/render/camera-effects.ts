import type { WallpaperId } from "@/lib/backdrops";
import type { CameraEffects, CameraFilter } from "@/lib/edit";
import type { Picture } from "./background";
import { blurredCopy, newCanvas } from "./blur";
import { type Ctx, paintWallpaper } from "./wallpapers";

/**
 * Effects for the camera, like a video call's: another room behind the person, filters, light
 * and a touch-up. They're drawn live over the untouched camera file. Everything uses plain
 * drawing and blending, because Safari has no canvas filters.
 */

type Sheet = ReturnType<typeof newCanvas>;

/** Whether an effect needs to know which part of the camera is the person. */
export const effectsNeedPerson = ({ room, light, soften }: CameraEffects) =>
  room.type !== "real" || light > 0 || soften > 0;

export const hasEffects = (effects: CameraEffects) =>
  effects.filter !== "none" || effectsNeedPerson(effects);

/** Rooms are blurred on a copy this big. More detail than this wouldn't survive the blur. */
const BLUR_SIDE = 360;
const STRONGEST_BLUR = 0.075;
/** Used on the whole camera while the person can't be told apart from their room. */
const HIDING_BLUR = 0.09;
const ROOM = { width: 1280, height: 720 };

type Blend = [mode: GlobalCompositeOperation, color: string | "self", strength: number];

/** Each filter is a few blended layers. "self" is the picture over itself, for contrast. */
const FILTERS: Record<CameraFilter, Blend[]> = {
  none: [],
  vivid: [
    ["overlay", "self", 0.32],
    ["soft-light", "#ffffff", 0.12],
  ],
  warm: [
    ["soft-light", "#ff9a3c", 0.5],
    ["screen", "#3a1a00", 0.5],
  ],
  cool: [
    ["soft-light", "#3a86ff", 0.48],
    ["screen", "#001a33", 0.5],
  ],
  rosy: [
    ["soft-light", "#ff5c8a", 0.42],
    ["screen", "#33101c", 0.6],
  ],
  film: [
    ["saturation", "#808080", 0.28],
    ["soft-light", "#ffb070", 0.4],
    ["lighten", "#2a2740", 0.85],
  ],
  mono: [["saturation", "#808080", 1]],
  noir: [
    ["saturation", "#808080", 1],
    ["overlay", "self", 0.6],
    ["multiply", "#8a8a8a", 0.25],
  ],
};

/** Colours whatever is already on the canvas. */
export function applyFilter(ctx: Ctx, filter: CameraFilter) {
  const { width, height } = ctx.canvas;
  ctx.save();
  for (const [mode, color, strength] of FILTERS[filter]) {
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = strength;
    if (color === "self") ctx.drawImage(ctx.canvas, 0, 0);
    else {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}

/** Touches up and lights whatever is on the canvas, before it's cut to the person. */
export function flatter(ctx: Ctx, { light, soften }: CameraEffects) {
  const { width, height } = ctx.canvas;
  if (soften > 0) {
    // Small marks vanish on a smaller copy. Laid over at part strength, features stay sharp.
    const cell = Math.max(1.5, Math.max(width, height) * 0.011);
    const small = newCanvas({ width: width / cell, height: height / cell });
    small.ctx.imageSmoothingQuality = "high";
    small.ctx.drawImage(ctx.canvas, 0, 0, small.canvas.width, small.canvas.height);
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = 0.6 * soften;
    ctx.drawImage(small.canvas, 0, 0, width, height);
    ctx.restore();
  }
  if (light > 0) {
    ctx.save();
    // Dodging multiplies, so a face brightens while dark hair stays dark instead of greying.
    ctx.globalCompositeOperation = "color-dodge";
    ctx.globalAlpha = light;
    ctx.fillStyle = "#30302c";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 0.18 * light;
    ctx.fillStyle = "#fff1e2";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/** Remembers its canvases and the last wallpaper, so a frame only pays for what changed. */
export function createCameraPainter() {
  const sheets = new Map<string, Sheet>();
  const sheet = (name: string, width: number, height: number) => {
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
    const known = sheets.get(name);
    if (known && known.canvas.width === w && known.canvas.height === h) {
      known.ctx.clearRect(0, 0, w, h);
      return known;
    }
    const made = newCanvas({ width: w, height: h });
    sheets.set(name, made);
    return made;
  };
  let wallpaper: { id: WallpaperId; canvas: OffscreenCanvas } | null = null;
  const wallpaperOf = (id: WallpaperId) => {
    if (wallpaper?.id !== id) {
      const { canvas, ctx } = newCanvas(ROOM);
      paintWallpaper(ctx, id, ROOM.width, ROOM.height);
      wallpaper = { id, canvas };
    }
    return wallpaper.canvas;
  };

  /**
   * The camera with its effects, `width` by `height`. `draw` puts a picture that lines up with
   * the camera onto a canvas of any size, given how much smaller it is.
   */
  return function paint({
    camera,
    mask,
    width,
    height,
    effects,
    draw,
  }: {
    camera: Picture;
    mask: Picture | undefined;
    width: number;
    height: number;
    effects: CameraEffects;
    draw: (ctx: Ctx, picture: Picture, scale: number) => void;
  }) {
    const out = sheet("out", width, height);
    const { room, light } = effects;
    const blurred = (amount: number) => {
      const scale = Math.min(1, BLUR_SIDE / Math.max(width, height));
      const small = sheet("small", width * scale, height * scale);
      const area = { x: 0, y: 0, width: small.canvas.width, height: small.canvas.height };
      const cell = Math.max(1.01, amount * Math.max(area.width, area.height));
      const lay = (times: number) => {
        const soft = blurredCopy(small.ctx, area, cell);
        for (let i = 0; i < times; i++) out.ctx.drawImage(soft, 0, 0, width, height);
      };
      out.ctx.imageSmoothingQuality = "high";
      draw(small.ctx, camera, scale);
      lay(1);
      if (!mask) return;
      // Blurred along with the room, the person would glow around their own edges. So the room
      // is blurred again without them, and laid down a few times to fill in where they stood.
      small.ctx.save();
      small.ctx.globalCompositeOperation = "destination-out";
      draw(small.ctx, mask, scale);
      draw(small.ctx, mask, scale);
      small.ctx.restore();
      lay(6);
    };

    if (room.type !== "real" && !mask) {
      // Someone who hid their room must never have it flash up while the person is being found.
      blurred(HIDING_BLUR);
      applyFilter(out.ctx, effects.filter);
      return out.canvas;
    }
    if (room.type === "blur") blurred(0.012 + room.amount * STRONGEST_BLUR);
    else if (room.type === "color") {
      out.ctx.fillStyle = room.color;
      out.ctx.fillRect(0, 0, width, height);
    } else if (room.type === "wallpaper") {
      const scale = Math.max(width / ROOM.width, height / ROOM.height);
      const [w, h] = [ROOM.width * scale, ROOM.height * scale];
      out.ctx.drawImage(wallpaperOf(room.id), (width - w) / 2, (height - h) / 2, w, h);
    } else draw(out.ctx, camera, 1);

    if (mask && effectsNeedPerson(effects)) {
      if (light > 0) {
        out.ctx.fillStyle = `rgb(0 0 0 / ${0.16 * light})`;
        out.ctx.fillRect(0, 0, width, height);
      }
      const person = sheet("person", width, height);
      draw(person.ctx, camera, 1);
      flatter(person.ctx, effects);
      person.ctx.save();
      person.ctx.globalCompositeOperation = "destination-in";
      person.ctx.imageSmoothingQuality = "high";
      draw(person.ctx, mask, 1);
      // Twice trims the edge, where a sliver of the old room would show against a new one.
      if (room.type === "wallpaper" || room.type === "color") draw(person.ctx, mask, 1);
      person.ctx.restore();
      out.ctx.drawImage(person.canvas, 0, 0);
    }
    applyFilter(out.ctx, effects.filter);
    return out.canvas;
  };
}

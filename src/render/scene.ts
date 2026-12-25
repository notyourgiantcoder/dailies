import { type CameraEffects, type Crop, type Edit, FULL_CROP, type Layout } from "@/lib/edit";
import {
  clamp,
  effectsAt,
  isShowing,
  layoutAt,
  NO_ZOOM,
  opacityAt,
  zoomAt,
  type ZoomFrame,
} from "@/lib/timeline";
import { createBackgroundCache, type Picture } from "./background";
import {
  below,
  type Box,
  type Boxes,
  coverCrop,
  layoutBoxes,
  longSide,
  mixBoxes,
  pictureRect,
  type Rect,
  type Size,
} from "./geometry";
import type { Caption } from "@/lib/words";
import {
  createCameraPainter,
  effectsNeedPerson,
  flatter,
  applyFilter,
  hasEffects,
} from "./camera-effects";
import { drawCaption } from "./captions";
import { changesPicture, drawMark, drawPictureMarks } from "./marks";
import { drawShapeDecor, isPlainBox, shapePath } from "./shapes";
import type { Ctx } from "./wallpapers";

/**
 * `cameraMask` is how sure a segmenter is that each spot of the camera is the person, in its
 * alpha. Cut-outs need it, and show the plain camera until it comes. Some camera effects need it
 * too: a hidden room stays hidden without it.
 */
export type Sources = {
  screen?: Picture;
  camera?: Picture;
  background?: Picture;
  cameraMask?: Picture;
};

/** One moment, fully worked out: what goes where, before anything is drawn. */
export type Frame = {
  stage: Size;
  /** Null for a screenshot, where every mark always shows. */
  timeMs: number | null;
  boxes: Boxes;
  zoom: ZoomFrame;
  /** The video that fills the frame. Zooms and marks belong to it. */
  main: "screen" | "camera";
  /** The part of the frame that shows the main video. */
  view: Rect;
  crops: { screen: Crop; camera: Crop };
  /** Where the whole main picture lies. Marks are placed against this. */
  picture: Rect;
};

/** Whether this moment needs `cameraMask`. */
export function needsMask(edit: Edit, { boxes, timeMs }: Frame) {
  if (boxes.camera.opacity <= 0) return false;
  const { from, to, progress } = effectsAt(edit, timeMs);
  return (
    boxes.cut === "cutout" || effectsNeedPerson(to) || (progress < 1 && effectsNeedPerson(from))
  );
}

const ratioOf = ({ width, height }: Size) => width / height;

export type Ratio = { screen?: number; camera?: number };
export const ratiosOf = ({ screen, camera }: Sources): Ratio => ({
  screen: screen && ratioOf(screen),
  camera: camera && ratioOf(camera),
});

export function planFrame(
  edit: Edit,
  stage: Size,
  raw: Ratio,
  timeMs: number | null,
  { ignoreZoom = false } = {},
): Frame {
  const only: Layout | null = !raw.screen ? "camera" : !raw.camera ? "screen" : null;
  const screenRatio = raw.screen ?? 16 / 9;
  const cameraRatio = raw.camera ?? 16 / 9;
  const cropRatio = edit.crop.width / edit.crop.height;
  const ratios = {
    screen: screenRatio * (raw.screen ? cropRatio : 1),
    camera: cameraRatio * (raw.screen ? 1 : cropRatio),
  };

  const { from, to, progress } = only
    ? { from: only, to: only, progress: 1 }
    : layoutAt(edit.scenes, edit.layout, timeMs ?? 0);
  const end = layoutBoxes(to, edit, ratios, stage);
  const boxes =
    progress < 1 ? mixBoxes(layoutBoxes(from, edit, ratios, stage), end, progress) : end;

  const zoom = timeMs === null || ignoreZoom ? NO_ZOOM : zoomAt(edit.zooms, timeMs);
  if (to === "both" && edit.camera.shrinksOnZoom) {
    boxes.camera = shrink(boxes.camera, 1 - 0.32 * clamp(zoom.scale - 1, 0, 1), edit.camera);
  }
  return finishFrame({
    edit,
    stage,
    raw,
    timeMs,
    boxes,
    zoom,
    main: to === "camera" ? "camera" : "screen",
  });
}

/** Works out the parts that follow from the boxes. Also used while boxes glide in the editor. */
export function finishFrame({
  edit,
  stage,
  raw,
  timeMs,
  boxes,
  zoom,
  main,
}: Pick<Frame, "stage" | "timeMs" | "boxes" | "zoom" | "main"> & {
  edit: Edit;
  raw: Ratio;
}): Frame {
  const view = main === "screen" ? below(boxes.screen, boxes.bar) : boxes.camera;
  const cameraCrop = raw.screen
    ? coverCrop(raw.camera ?? 16 / 9, ratioOf(boxes.camera))
    : edit.crop;
  const crops = { screen: raw.screen ? edit.crop : FULL_CROP, camera: cameraCrop };
  return {
    stage,
    timeMs,
    boxes,
    zoom,
    main,
    view,
    crops,
    picture: pictureRect(view, crops[main], zoom),
  };
}

const shrink = (box: Box, by: number, { x, y }: { x: number; y: number }): Box => ({
  ...box,
  // Shrinks towards the edge it is nearest, so it doesn't drift inwards.
  x: box.x + box.width * (1 - by) * x,
  y: box.y + box.height * (1 - by) * y,
  width: box.width * by,
  height: box.height * by,
  radius: box.radius * by,
});

/**
 * Draws moments of a recording or screenshot. The player, both editors and
 * exports all use this, so what you see is always what you get.
 */
export function createSceneRenderer() {
  const backgroundFor = createBackgroundCache();
  const cutoutLayer = createLayer();
  // One for each side of a fade, so their canvases keep their size.
  const painters = [createCameraPainter(), createCameraPainter()];

  /**
   * `isSolid` skips fades, so a mark can be seen while it is being edited. `captions` are the
   * recording's subtitles, drawn when the edit turns them on.
   */
  return function draw(
    ctx: Ctx,
    edit: Edit,
    sources: Sources,
    frame: Frame,
    { isSolid = false, captions }: { isSolid?: boolean; captions?: readonly Caption[] } = {},
  ) {
    const { stage, boxes, main, view, picture, timeMs } = frame;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      backgroundFor(edit.background, stage, edit.backgroundBlur, sources.background),
      0,
      0,
    );

    // Marks made for the screen would hide the wrong things on a face.
    const isOnTarget = main === "screen" || !sources.screen;
    const showing = edit.marks.filter((mark) => timeMs === null || isShowing(mark, timeMs));
    const pictureMarks = isOnTarget ? showing.filter((mark) => changesPicture(mark.type)) : [];

    const drawScreen = () => {
      if (!sources.screen || boxes.screen.opacity <= 0) return;
      const box = boxes.screen;
      const outline = (path: CanvasPath) =>
        void path.roundRect(box.x, box.y, box.width, box.height, box.radius);
      framed(ctx, box, edit.frame.shadow, stage, outline, () => {
        if (boxes.bar > 0) drawWindowBar(ctx, box, boxes.bar, edit.frame);
        const area = below(box, boxes.bar);
        const zoom = main === "screen" ? frame.zoom : NO_ZOOM;
        drawPicture(ctx, sources.screen!, pictureRect(area, frame.crops.screen, zoom), area);
        if (main === "screen") drawPictureMarks(ctx, pictureMarks, picture, view);
      });
      drawBorder(ctx, box, edit, stage);
    };
    const drawCamera = () => {
      if (!sources.camera || boxes.camera.opacity <= 0) return;
      const box = boxes.camera;
      const isMain = main === "camera";
      const rect = pictureRect(box, frame.crops.camera, isMain ? frame.zoom : NO_ZOOM);
      if (boxes.cut === "cutout" && sources.cameraMask) {
        const { from, to, progress } = effectsAt(edit, timeMs);
        const effects = progress < 0.5 ? from : to;
        drawCutout(ctx, sources.camera, sources.cameraMask, rect, box, {
          edit,
          effects,
          stage,
          layer: cutoutLayer,
        });
        return;
      }
      const shape = boxes.cut === "cutout" ? null : boxes.cut;
      const seconds = (timeMs ?? 0) / 1000;
      const outline = (path: CanvasPath) => {
        if (!shape || isPlainBox(shape))
          path.roundRect(box.x, box.y, box.width, box.height, box.radius);
        else return shapePath(shape, box, seconds);
      };
      const shadow = isMain ? edit.frame.shadow : edit.camera.shadow;
      // The blimp's fins and gondola sit behind its envelope, as in the logo.
      if (shape) {
        ctx.save();
        ctx.globalAlpha = clamp(box.opacity, 0, 1);
        drawShapeDecor(ctx, shape, box);
        ctx.restore();
      }
      framed(ctx, box, shadow, stage, outline, () => {
        const { isMirrored } = edit.camera;
        const paint = (effects: CameraEffects, paintCamera: (typeof painters)[number]) => {
          if (!hasEffects(effects)) {
            return drawPicture(ctx, sources.camera!, rect, box, isMirrored);
          }
          const width = Math.max(1, Math.ceil(box.width));
          const height = Math.max(1, Math.ceil(box.height));
          const painted = paintCamera({
            camera: sources.camera!,
            mask: sources.cameraMask,
            width,
            height,
            effects,
            draw: (own, picture, scale) => {
              own.save();
              own.scale(scale, scale);
              own.translate(-box.x, -box.y);
              drawPicture(own, picture, rect, box, isMirrored);
              own.restore();
            },
          });
          ctx.drawImage(painted, box.x, box.y, width, height);
        };
        const { from, to, progress } = effectsAt(edit, timeMs);
        if (progress < 1) paint(from, painters[1]);
        ctx.save();
        ctx.globalAlpha *= progress;
        if (progress > 0) paint(to, painters[0]);
        ctx.restore();
        if (isMain) drawPictureMarks(ctx, pictureMarks, picture, view);
      });
      if (isMain) drawBorder(ctx, box, edit, stage);
    };

    drawScreen();
    drawCamera();
    for (const mark of showing) {
      drawMark(ctx, mark, picture, timeMs === null || isSolid ? 1 : opacityAt(mark, timeMs));
    }
    if (edit.captions.isOn && captions && timeMs !== null) {
      drawCaption(ctx, edit.captions, captions, timeMs, stage);
    }
  };
}

/**
 * Casts a shadow, then draws inside an outline. `outline` adds a rounded box to the current
 * path, or returns a path of its own for the other shapes.
 */
function framed(
  ctx: Ctx,
  box: Box,
  shadow: number,
  stage: Size,
  outline: (path: CanvasPath) => Path2D | void,
  paint: () => void,
) {
  const unit = longSide(stage);
  ctx.save();
  ctx.globalAlpha = clamp(box.opacity, 0, 1);
  ctx.beginPath();
  const own = outline(ctx) ?? undefined;
  const fill = () => (own ? ctx.fill(own) : ctx.fill());
  if (shadow > 0) {
    ctx.save();
    ctx.shadowColor = `rgb(10 4 30 / ${0.5 * shadow})`;
    ctx.shadowBlur = 0.045 * shadow * unit;
    ctx.shadowOffsetY = 0.012 * shadow * unit;
    ctx.fillStyle = "#000";
    fill();
    ctx.restore();
  }
  if (own) ctx.clip(own);
  else ctx.clip();
  paint();
  ctx.restore();
}

type Layer = () => { canvas: HTMLCanvasElement | OffscreenCanvas; ctx: Ctx };

/** A spare canvas, made once and reused, for drawing a cut-out before it goes on the stage. */
function createLayer(): Layer {
  let made: ReturnType<Layer> | null = null;
  return () => {
    if (made) return made;
    const canvas =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(1, 1)
        : document.createElement("canvas");
    made = { canvas, ctx: canvas.getContext("2d") as Ctx };
    return made;
  };
}

/** The speaker alone, their background taken away by the mask, standing on the stage. */
function drawCutout(
  ctx: Ctx,
  camera: Picture,
  mask: Picture,
  rect: Rect,
  box: Box,
  {
    edit,
    effects,
    stage,
    layer,
  }: { edit: Edit; effects: CameraEffects; stage: Size; layer: Layer },
) {
  const { canvas, ctx: own } = layer();
  const width = Math.max(1, Math.ceil(box.width));
  const height = Math.max(1, Math.ceil(box.height));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  } else own.clearRect(0, 0, width, height);
  own.save();
  own.translate(-box.x, -box.y);
  drawPicture(own, camera, rect, box, edit.camera.isMirrored);
  own.restore();
  flatter(own, effects);
  applyFilter(own, effects.filter);
  own.save();
  own.translate(-box.x, -box.y);
  // Keeps only the person. The mask is small, so smoothing it softens the edge nicely.
  own.globalCompositeOperation = "destination-in";
  own.imageSmoothingQuality = "high";
  drawPicture(own, mask, rect, box, edit.camera.isMirrored);
  own.restore();
  const unit = longSide(stage);
  ctx.save();
  ctx.globalAlpha = clamp(box.opacity, 0, 1);
  if (edit.camera.shadow > 0) {
    ctx.shadowColor = `rgb(10 4 30 / ${0.42 * edit.camera.shadow})`;
    ctx.shadowBlur = 0.03 * edit.camera.shadow * unit;
    ctx.shadowOffsetX = 0.004 * unit;
    ctx.shadowOffsetY = 0.008 * edit.camera.shadow * unit;
  }
  ctx.drawImage(canvas, box.x, box.y, width, height);
  ctx.restore();
}

function drawPicture(ctx: Ctx, { image }: Picture, rect: Rect, area: Rect, isMirrored = false) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.width, area.height);
  ctx.clip();
  if (isMirrored) {
    ctx.translate(area.x * 2 + area.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height);
  ctx.restore();
}

function drawBorder(ctx: Ctx, box: Box, { frame: { border } }: Edit, stage: Size) {
  const width = border.width * longSide(stage);
  if (width <= 0 || border.opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = border.opacity * box.opacity;
  ctx.strokeStyle = border.color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(
    box.x - width / 2,
    box.y - width / 2,
    box.width + width,
    box.height + width,
    box.radius + width / 2,
  );
  ctx.stroke();
  ctx.restore();
}

function drawWindowBar(ctx: Ctx, box: Rect, height: number, frame: Edit["frame"]) {
  ctx.fillStyle = "#f3f0fa";
  ctx.fillRect(box.x, box.y, box.width, height + 1);
  const middle = box.y + height / 2;
  ctx.fillStyle = "#cfc6e6";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(box.x + height * (0.72 + i * 0.52), middle, height * 0.155, 0, Math.PI * 2);
    ctx.fill();
  }
  if (frame.window !== "browser") return;

  const width = Math.min(box.width * 0.5, box.width - height * 5);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(
    box.x + (box.width - width) / 2,
    middle - height * 0.31,
    width,
    height * 0.62,
    height * 0.2,
  );
  ctx.fill();
  if (!frame.address) return;
  ctx.fillStyle = "#5d6068";
  ctx.font = `500 ${height * 0.38}px "Instrument Sans Variable", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(frame.address, box.x + box.width / 2, middle + height * 0.02, width - height * 0.6);
  ctx.textAlign = "start";
}

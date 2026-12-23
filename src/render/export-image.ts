import type { Edit } from "@/lib/edit";
import { MAX_IMAGE_BYTES } from "@/lib/recording";
import type { Picture } from "./background";
import { newCanvas } from "./blur";
import { stageRatio } from "./geometry";
import { createSceneRenderer, planFrame, ratiosOf } from "./scene";

const LONGEST_SIDE = 4096;

/** Flattens a screenshot and its edits, sized so the picture keeps its own pixels. */
export async function renderScreenshot(edit: Edit, screen: Picture, background?: Picture) {
  await document.fonts.load('650 20px "Instrument Sans Variable"');
  const sources = { screen, background };
  const ratio = ratiosOf(sources);
  const shape = stageRatio(edit, ratio.screen! * (edit.crop.width / edit.crop.height));
  const trial = { width: 1000, height: 1000 / shape };
  const shown = planFrame(edit, trial, ratio, null).view.width;
  const wanted = (edit.crop.width * screen.width * trial.width) / shown;
  const scale = Math.min(wanted, LONGEST_SIDE, LONGEST_SIDE * shape) / trial.width;
  const stage = {
    width: Math.round(trial.width * scale),
    height: Math.round(trial.height * scale),
  };
  const { canvas, ctx } = newCanvas(stage);
  createSceneRenderer()(ctx, edit, sources, planFrame(edit, stage, ratio, null));
  return canvas;
}

/** Shrinks a picture to a sensible size and to what the server accepts. */
export async function packImage(source: Picture, longestSide = LONGEST_SIDE): Promise<Blob> {
  let scale = Math.min(1, longestSide / Math.max(source.width, source.height));
  for (;;) {
    const { canvas, ctx } = newCanvas({
      width: source.width * scale,
      height: source.height * scale,
    });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
    // PNG keeps small text perfect. Photos are too big for it, so they become JPEG.
    for (const options of [{ type: "image/png" }, { type: "image/jpeg", quality: 0.92 }]) {
      const blob = await canvas.convertToBlob(options);
      if (blob.size <= MAX_IMAGE_BYTES) return blob;
    }
    scale *= 0.75;
  }
}

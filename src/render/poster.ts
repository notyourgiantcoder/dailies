import { mediaPath } from "@/lib/api";
import type { Edit } from "@/lib/edit";
import type { Recording, TrackKind } from "@/lib/recording";
import { keptVideo } from "@/lib/video-file";
import { clipsOf, toSource, totalLength } from "@/lib/timeline";
import type { Picture } from "./background";
import { newCanvas } from "./blur";
import { openFrames } from "./frames";
import { createSceneRenderer, needsMask, planFrame, ratiosOf, type Sources } from "./scene";
import { createPersonSegmenter, usesPerson } from "./segment";
import type { Ctx } from "./wallpapers";

/** The shape chat apps show without cropping. */
export const POSTER = { width: 1200, height: 675 };
const LOOK_AT_MS = 1000;

/** The picture chat apps show beside a video's link: an early moment, with its edits. */
export async function renderVideoPoster(recording: Recording, edit: Edit, background?: Picture) {
  const clips = clipsOf(edit.clips, recording.durationMs);
  const atMs = toSource(clips, Math.min(LOOK_AT_MS, totalLength(clips) / 2));
  // Pixels can only be read back from our own address, or this device's copy.
  const open = async (kind: TrackKind) => {
    if (!recording.tracks[kind]) return null;
    const kept = await keptVideo(recording.id, kind);
    return openFrames(kept ?? `${mediaPath(recording.id, kind)}?direct`);
  };
  const [screen, camera] = await Promise.all([open("screen"), open("camera")]);
  try {
    const [screenAt, cameraAt] = await Promise.all([
      screen?.at(atMs),
      camera?.at(atMs - recording.cameraOffsetMs),
    ]);
    const { canvas, ctx } = await drawPoster(
      edit,
      { screen: screenAt, camera: cameraAt, background },
      atMs,
    );
    drawPlayButton(ctx);
    return toJpeg(canvas);
  } finally {
    screen?.close();
    camera?.close();
  }
}

export async function renderScreenshotPoster(edit: Edit, screen: Picture, background?: Picture) {
  const { canvas } = await drawPoster(edit, { screen, background }, null);
  return toJpeg(canvas);
}

async function drawPoster(edit: Edit, sources: Sources, atMs: number | null) {
  await document.fonts.load('650 20px "Instrument Sans Variable"');
  const wide: Edit = { ...edit, aspect: "wide" };
  const target = newCanvas(POSTER);
  const frame = planFrame(wide, POSTER, ratiosOf(sources), atMs);
  if (sources.camera && usesPerson(edit) && needsMask(wide, frame)) {
    // Without it the picture still works: a hidden room is blurred along with the person.
    const segmenter = await createPersonSegmenter().catch(() => null);
    const { image, width, height } = sources.camera;
    sources = { ...sources, cameraMask: segmenter?.maskOf(image, width, height) };
    segmenter?.close();
  }
  createSceneRenderer()(target.ctx, wide, sources, frame);
  return target;
}

/** JPEG, because some chat apps skip previews that are too heavy. */
const toJpeg = (canvas: OffscreenCanvas) =>
  canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });

function drawPlayButton(ctx: Ctx) {
  const [x, y, radius] = [POSTER.width / 2, POSTER.height / 2, 68];
  ctx.save();
  ctx.shadowColor = "rgb(20 22 28 / 0.35)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = ctx.strokeStyle = "#4f9a0a";
  ctx.lineWidth = 10;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 25);
  ctx.lineTo(x + 29, y);
  ctx.lineTo(x - 15, y + 25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

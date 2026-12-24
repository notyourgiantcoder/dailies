import type { Picture } from "./background";

/**
 * Finds the person in camera frames, for the cut-out layouts. MediaPipe's selfie segmenter runs
 * on a small copy of each frame, so it keeps up with playback on an ordinary laptop. The library
 * and model load only when a cut-out is first shown.
 */

const VERSION = "1.5.0";
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
/** The model looks at 256 × 256, so more than this is wasted work. */
const LONG_SIDE = 256;

export type PersonSegmenter = {
  /** The mask for one frame: white where the person is, clear elsewhere. */
  maskOf(image: CanvasImageSource, width: number, height: number): Picture | undefined;
  close(): void;
};

type Canvas = HTMLCanvasElement | OffscreenCanvas;
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const makeCanvas = (width: number, height: number): Canvas => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

let loading: Promise<typeof import("@mediapipe/tasks-vision")> | null = null;
const loadLibrary = () => (loading ??= import("@mediapipe/tasks-vision"));

export async function createPersonSegmenter(): Promise<PersonSegmenter> {
  const { FilesetResolver, ImageSegmenter } = await loadLibrary();
  const files = await FilesetResolver.forVisionTasks(WASM);
  const open = (delegate: "GPU" | "CPU") =>
    ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  // Some machines have no usable graphics for it. The processor is slower but always there.
  const segmenter = await open("GPU").catch(() => open("CPU"));

  let input: { canvas: Canvas; ctx: Context } | null = null;
  let output: { canvas: Canvas; ctx: Context; pixels: ImageData } | null = null;
  let lastTime = 0;

  return {
    maskOf(image, width, height) {
      if (!width || !height) return undefined;
      const scale = LONG_SIDE / Math.max(width, height);
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (!input || input.canvas.width !== w || input.canvas.height !== h) {
        const canvas = makeCanvas(w, h);
        input = { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true }) as Context };
        const out = makeCanvas(w, h);
        const ctx = out.getContext("2d") as Context;
        output = { canvas: out, ctx, pixels: ctx.createImageData(w, h) };
      }
      input.ctx.drawImage(image, 0, 0, w, h);
      // Video mode wants time to move forward, even when the player jumps back.
      lastTime = Math.max(lastTime + 1, performance.now());
      let mask: Float32Array | null = null;
      segmenter.segmentForVideo(input.canvas as HTMLCanvasElement, lastTime, (result) => {
        const found = result.confidenceMasks?.[0];
        mask = found ? found.getAsFloat32Array().slice() : null;
      });
      if (!mask || !output) return undefined;
      const sure = mask as Float32Array;
      const { data } = output.pixels;
      for (let i = 0; i < sure.length; i++) {
        // A gentle curve: unsure edges fade instead of flickering in and out.
        const alpha = Math.min(1, Math.max(0, (sure[i] - 0.25) / 0.5));
        const at = i * 4;
        data[at] = 255;
        data[at + 1] = 255;
        data[at + 2] = 255;
        data[at + 3] = alpha * 255;
      }
      output.ctx.putImageData(output.pixels, 0, 0);
      return { image: output.canvas, width: w, height: h };
    },
    close: () => segmenter.close(),
  };
}

/** True when an edit shows a cut-out at any point. */
export const usesCutout = (edit: { layout: string; scenes: readonly { layout: string }[] }) =>
  [edit.layout, ...edit.scenes.map((scene) => scene.layout)].some((id) => id.startsWith("cutout"));

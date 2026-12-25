import type { Edit } from "@/lib/edit";
import type { Picture } from "./background";
import { effectsNeedPerson } from "./camera-effects";

/**
 * Finds the person in camera frames, for the cut-out layouts and camera effects. MediaPipe's selfie segmenter runs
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

/**
 * Why cut-outs can't be made in this window, once that's known, for the Layout panel to say.
 * MediaPipe reads every frame through the graphics card, even when its model runs on the
 * processor, so a browser or computer that won't share the graphics card can't make cut-outs.
 */
let trouble: string | null = null;
const troubleListeners = new Set<() => void>();
export const cutoutTrouble = {
  get: () => trouble,
  subscribe(listener: () => void) {
    troubleListeners.add(listener);
    return () => void troubleListeners.delete(listener);
  },
};

function giveUp(why: string, error?: unknown) {
  if (trouble) return;
  trouble = why;
  console.warn(why, ...(error === undefined ? [] : [error]));
  for (const listener of troubleListeners) listener();
}

const NO_GRAPHICS =
  "Cut-outs need the graphics card, and this browser isn't letting Blimp use it, so the camera shows whole.";
const STOPPED =
  "The cut-out stopped working in this browser, so the camera shows whole. It may work after a reload, or in another browser.";

/** Makes no masks, so cut-outs show the whole camera, which still works. */
const NO_SEGMENTER: PersonSegmenter = { maskOf: () => undefined, close: () => undefined };

/** Whether the browser hands out the WebGL 2 that MediaPipe takes each frame in through. */
function hasGraphics() {
  try {
    const gl = makeCanvas(1, 1).getContext("webgl2") as WebGL2RenderingContext | null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export async function createPersonSegmenter(): Promise<PersonSegmenter> {
  // Each failed try writes the same crash to the console, so once a visit is enough.
  if (trouble) return NO_SEGMENTER;
  if (!hasGraphics()) {
    giveUp(NO_GRAPHICS);
    return NO_SEGMENTER;
  }
  const { FilesetResolver, ImageSegmenter } = await loadLibrary();
  const files = await FilesetResolver.forVisionTasks(WASM);
  // The model runs on the processor. Its mask is read back as numbers each frame, which from
  // the graphics card stalls it and costs what it saved.
  const segmenter = await quietly(() =>
    ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: "CPU" },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    }),
  );
  if (crash) {
    segmenter.close();
    giveUp(STOPPED, crash);
    return NO_SEGMENTER;
  }

  let input: { canvas: Canvas; ctx: Context } | null = null;
  let output: { canvas: Canvas; ctx: Context; pixels: ImageData } | null = null;
  let lastTime = 0;

  return {
    maskOf(image, width, height) {
      if (trouble || !width || !height) return undefined;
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
      const frame = input.canvas as HTMLCanvasElement;
      let mask: Float32Array | null = null;
      try {
        quietly(() =>
          segmenter.segmentForVideo(frame, lastTime, (result) => {
            const found = result.confidenceMasks?.[0];
            mask = found ? found.getAsFloat32Array().slice() : null;
          }),
        );
      } catch (error) {
        giveUp(STOPPED, error);
        return undefined;
      }
      if (crash) {
        giveUp(STOPPED, crash);
        return undefined;
      }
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
    close() {
      try {
        segmenter.close();
      } catch {
        // One that failed may not close cleanly; it's being let go either way.
      }
    },
  };
}

/**
 * MediaPipe writes its own log lines as console errors: notes ("INFO: Created TensorFlow Lite
 * XNNPACK delegate…") and, when the graphics card fails it, the crash itself, which is caught
 * above and explained once instead.
 */
const MEDIAPIPE_LOG = /^(INFO|WARNING):|^[IWEF]\d{4} /;

const MEDIAPIPE_CRASH = /^F\d{4} /;

let quietDepth = 0;
let consoleError: typeof console.error = console.error;
/** The last crash MediaPipe reported, which it may do without throwing. */
let crash: string | null = null;

/** Runs MediaPipe with its log lines kept out of the console. Safe when calls overlap. */
function quietly<T>(run: () => T): T {
  if (quietDepth++ === 0) {
    consoleError = console.error;
    console.error = (...parts: unknown[]) => {
      if (typeof parts[0] === "string" && MEDIAPIPE_LOG.test(parts[0])) {
        if (MEDIAPIPE_CRASH.test(parts[0])) crash = parts[0].trim();
        return;
      }
      consoleError(...parts);
    };
  }
  const done = () => {
    if (--quietDepth === 0) console.error = consoleError;
  };
  try {
    const result = run();
    if (result instanceof Promise) return result.finally(done) as T;
    done();
    return result;
  } catch (failure) {
    done();
    throw failure;
  }
}

/** True when any moment of an edit needs the person told apart from their room. */
export const usesPerson = (
  edit: Parameters<typeof usesCutout>[0] & Pick<Edit, "camera" | "effectParts">,
) =>
  usesCutout(edit) ||
  [edit.camera, ...edit.effectParts].some(({ effects }) => effectsNeedPerson(effects));

/** True when an edit shows a cut-out at any point. */
export const usesCutout = (edit: { layout: string; scenes: readonly { layout: string }[] }) =>
  [edit.layout, ...edit.scenes.map((scene) => scene.layout)].some((id) => id.startsWith("cutout"));

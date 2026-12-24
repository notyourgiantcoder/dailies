import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the fake MediaPipe does on each frame. */
let onFrame: () => void = () => undefined;

vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  ImageSegmenter: {
    createFromOptions: async () => ({
      segmentForVideo: (
        _frame: unknown,
        _time: number,
        done: (result: { confidenceMasks: { getAsFloat32Array(): Float32Array }[] }) => void,
      ) => {
        onFrame();
        done({ confidenceMasks: [{ getAsFloat32Array: () => new Float32Array(4).fill(1) }] });
      },
      close: () => undefined,
    }),
  },
}));

/** A canvas that can do just enough: 2D drawing, and WebGL 2 when `hasWebGl` says so. */
let hasWebGl = true;
class FakeCanvas {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(kind: string) {
    if (kind === "webgl2") return hasWebGl ? { getExtension: () => null } : null;
    return {
      drawImage: () => undefined,
      putImageData: () => undefined,
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    };
  }
}

const CRASH =
  "F1224 10:28:21.939000 1833248 gl_context.cc:1025] Check failed: delegate_graph_context";

async function freshModule() {
  vi.resetModules();
  return import("@/render/segment");
}

describe("the camera cut-out", () => {
  let errors: unknown[][];
  let warnings: unknown[][];

  beforeEach(() => {
    vi.stubGlobal("OffscreenCanvas", FakeCanvas);
    hasWebGl = true;
    onFrame = () => undefined;
    errors = [];
    warnings = [];
    vi.spyOn(console, "error").mockImplementation((...parts) => void errors.push(parts));
    vi.spyOn(console, "warn").mockImplementation((...parts) => void warnings.push(parts));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("makes a mask when MediaPipe works", async () => {
    const { createPersonSegmenter, cutoutTrouble } = await freshModule();
    const segmenter = await createPersonSegmenter();
    expect(segmenter.maskOf({} as CanvasImageSource, 64, 64)).toBeDefined();
    expect(cutoutTrouble.get()).toBeNull();
    expect(errors).toEqual([]);
  });

  it("shows the whole camera, says why once, and keeps the crash out of the console", async () => {
    const { createPersonSegmenter, cutoutTrouble } = await freshModule();
    const told = vi.fn();
    cutoutTrouble.subscribe(told);
    const segmenter = await createPersonSegmenter();
    // How it fails on some graphics cards: a fatal log line, then an exception.
    onFrame = () => {
      console.error(CRASH);
      throw new Error("Aborted()");
    };
    for (let frame = 0; frame < 5; frame++) {
      expect(segmenter.maskOf({} as CanvasImageSource, 64, 64)).toBeUndefined();
    }
    expect(cutoutTrouble.get()).toMatch(/camera shows whole/);
    expect(told).toHaveBeenCalledTimes(1);
    expect(warnings).toHaveLength(1);
    expect(errors).toEqual([]);
    // The console is back to normal afterwards.
    console.error("a real error");
    expect(errors).toEqual([["a real error"]]);
  });

  it("gives up when MediaPipe reports a crash without throwing", async () => {
    const { createPersonSegmenter, cutoutTrouble } = await freshModule();
    const segmenter = await createPersonSegmenter();
    onFrame = () => console.error(CRASH);
    expect(segmenter.maskOf({} as CanvasImageSource, 64, 64)).toBeUndefined();
    expect(cutoutTrouble.get()).not.toBeNull();
    expect(errors).toEqual([]);
  });

  it("doesn't start MediaPipe without WebGL 2", async () => {
    hasWebGl = false;
    const { createPersonSegmenter, cutoutTrouble } = await freshModule();
    const segmenter = await createPersonSegmenter();
    expect(segmenter.maskOf({} as CanvasImageSource, 64, 64)).toBeUndefined();
    expect(cutoutTrouble.get()).toMatch(/graphics card/);
  });

  it("hides MediaPipe's notes but not other errors", async () => {
    const { createPersonSegmenter } = await freshModule();
    const segmenter = await createPersonSegmenter();
    onFrame = () => {
      console.error("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.");
      console.error("something else");
    };
    segmenter.maskOf({} as CanvasImageSource, 64, 64);
    expect(errors).toEqual([["something else"]]);
  });
});

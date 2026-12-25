import { describe, expect, it } from "vitest";
import { DEFAULT_EDIT, type Edit, editSchema, NO_EFFECTS, readEdit } from "@/lib/edit";
import { effectsAt } from "@/lib/timeline";
import { coverCrop, layoutBoxes, pictureRect, stageRatio } from "@/render/geometry";
import { needsMask, planFrame } from "@/render/scene";
import { usesPerson } from "@/render/segment";
import { stretch } from "@/render/stretch";

const STAGE = { width: 1600, height: 900 };
const RATIO = { screen: 16 / 9, camera: 4 / 3 };

describe("readEdit", () => {
  const older = {
    backdrop: "cobalt",
    layout: "split",
    frame: { padding: 0.04, radius: 0.01, shadow: 0.3 },
    camera: { x: 0.2, y: 0.8, size: 0.2, shape: "wide" },
    trim: { startMs: 500, endMs: null },
    zooms: [],
  };
  it("carries an edit from the first version over", () => {
    const edit = readEdit(older, 8000);
    expect(editSchema.safeParse(edit).success).toBe(true);
    expect(edit).toMatchObject({
      background: { type: "wallpaper", id: "cobalt" },
      layout: "split",
      camera: { x: 0.2, shape: "wide" },
      clips: [{ startMs: 500, endMs: 8000, speed: 1 }],
    });
  });
  it("keeps an edit saved before camera effects, and gives it none", () => {
    const { effects, ...camera } = DEFAULT_EDIT.camera;
    const saved = { ...DEFAULT_EDIT, aspect: "square", camera: { ...camera, size: 0.3 } };
    const edit = readEdit(saved, 8000);
    expect(edit).toMatchObject({ aspect: "square", camera: { size: 0.3, effects } });
  });
  it("falls back to the defaults for anything unreadable", () => {
    expect(readEdit({ nonsense: true }, 8000)).toEqual(DEFAULT_EDIT);
  });
});

describe("effects that change along the way", () => {
  const blur = { ...NO_EFFECTS, room: { type: "blur" as const, amount: 0.75 } };
  const mono = { ...NO_EFFECTS, filter: "mono" as const };
  const edit: Edit = {
    ...DEFAULT_EDIT,
    effectParts: [
      { id: "a", startMs: 2000, endMs: 4000, effects: blur },
      { id: "b", startMs: 4000, endMs: 6000, effects: mono },
    ],
  };
  it("keeps an edit saved before they could, and gives it none", () => {
    const { effectParts, ...older } = { ...DEFAULT_EDIT, aspect: "square" as const };
    expect(readEdit(older, 8000)).toEqual({ ...older, effectParts });
  });
  it("shows each part's own, and the usual ones around them", () => {
    expect(effectsAt(edit, 1000)).toEqual({ from: NO_EFFECTS, to: NO_EFFECTS, progress: 1 });
    expect(effectsAt(edit, 3000)).toEqual({ from: NO_EFFECTS, to: blur, progress: 1 });
    expect(effectsAt(edit, 5000)).toEqual({ from: blur, to: mono, progress: 1 });
    expect(effectsAt(edit, null).to).toBe(NO_EFFECTS);
  });
  it("fades from one to the next", () => {
    const [inside, after] = [effectsAt(edit, 4100), effectsAt(edit, 6100)];
    expect(inside).toMatchObject({ from: blur, to: mono });
    expect(after).toMatchObject({ from: mono, to: NO_EFFECTS });
    for (const { progress } of [inside, after]) {
      expect(progress).toBeGreaterThan(0);
      expect(progress).toBeLessThan(1);
    }
  });
  it("looks for the person only while a part needs them", () => {
    const needed = (ms: number) => needsMask(edit, planFrame(edit, STAGE, RATIO, ms));
    expect(usesPerson(edit)).toBe(true);
    expect([1000, 3000, 4100, 5000].map(needed)).toEqual([false, true, true, false]);
  });
});

describe("layout", () => {
  it("keeps the screen inside the padding in every shape", () => {
    for (const stage of [STAGE, { width: 900, height: 1600 }, { width: 1000, height: 1000 }]) {
      const { screen, camera } = layoutBoxes("split", DEFAULT_EDIT, RATIO, stage);
      for (const box of [screen, camera]) {
        expect(box.x).toBeGreaterThan(0);
        expect(box.y).toBeGreaterThan(0);
        expect(box.x + box.width).toBeLessThan(stage.width);
        expect(box.y + box.height).toBeLessThan(stage.height);
      }
    }
  });
  it("leaves equal space on every side when the shape is automatic", () => {
    const edit: Edit = { ...DEFAULT_EDIT, aspect: "auto" };
    for (const picture of [2.2, 0.6]) {
      const width = 1000;
      const stage = { width, height: width / stageRatio(edit, picture) };
      const { screen } = layoutBoxes("screen", edit, { screen: picture, camera: 1 }, stage);
      expect(screen.x).toBeCloseTo(screen.y, 0);
      expect(screen.width / screen.height).toBeCloseTo(picture);
    }
  });
  it("cuts the camera to its shape without stretching it", () => {
    const { width, height } = coverCrop(16 / 9, 1);
    expect(width * (16 / 9)).toBeCloseTo(height);
  });
});

describe("pictureRect", () => {
  const view = { x: 100, y: 50, width: 800, height: 400 };
  it("stops a zoom at the picture's edge", () => {
    const crop = { x: 0, y: 0, width: 1, height: 1 };
    const rect = pictureRect(view, crop, { scale: 2, x: 0, y: 1 });
    expect(rect).toEqual({ x: 100, y: -350, width: 1600, height: 800 });
  });
  it("lines the cropped part up with the view", () => {
    const crop = { x: 0.25, y: 0.5, width: 0.5, height: 0.5 };
    const rect = pictureRect(view, crop, { scale: 1, x: 0.5, y: 0.5 });
    expect(rect.x + crop.x * rect.width).toBe(view.x);
    expect(rect.y + crop.y * rect.height).toBe(view.y);
  });
});

describe("planFrame", () => {
  it("shows a screenshot's marks without needing a time", () => {
    expect(planFrame(DEFAULT_EDIT, STAGE, { screen: 1.5 }, null)).toMatchObject({
      main: "screen",
      zoom: { scale: 1 },
    });
  });
  it("fills the frame with the camera when there is no screen", () => {
    expect(planFrame(DEFAULT_EDIT, STAGE, { camera: 16 / 9 }, 0).main).toBe("camera");
  });
});

describe("stretch", () => {
  const rate = 48_000;
  const tone = Float32Array.from({ length: rate }, (_, i) =>
    Math.sin((2 * Math.PI * 220 * i) / rate),
  );
  const crossings = (samples: Float32Array) =>
    samples.reduce(
      (count, value, i) => count + (i > 0 && value >= 0 && samples[i - 1] < 0 ? 1 : 0),
      0,
    );

  it("changes the length but not the pitch", () => {
    for (const speed of [0.5, 1.5, 2]) {
      const [output] = stretch([tone], speed, rate);
      expect(output.length).toBe(Math.round(rate / speed));
      const pitch = crossings(output) / (output.length / rate);
      expect(Math.abs(pitch - 220)).toBeLessThan(6);
    }
  });
});

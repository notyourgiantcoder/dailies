import { beforeEach, describe, expect, it, vi } from "vitest";
import { type Action, applyActions, findWords, pausesBetween } from "@/lib/assistant";
import { DEFAULT_EDIT, type Edit, editSchema } from "@/lib/edit";
import { clipsOf, keptShare, totalLength } from "@/lib/timeline";
import type { StoredRecording } from "@/server/store";

const DURATION = 20_000;
/** "So um this is the pricing page", a pause, then "um the pricing is simple". */
const words = [
  ["So", 500],
  ["um,", 1000],
  ["this", 1500],
  ["is", 2000],
  ["the", 2500],
  ["Pricing", 3000],
  ["page.", 3500],
  ["Um", 9000],
  ["the", 9500],
  ["pricing", 10_000],
  ["is", 10_500],
  ["simple.", 11_000],
].map(([text, startMs]) => ({
  text: text as string,
  startMs: startMs as number,
  endMs: (startMs as number) + 400,
}));

let made = 0;
const facts = {
  durationMs: DURATION,
  words,
  hasScreen: true,
  hasCamera: true,
  makeId: () => `id${made++}`,
};
const run = (actions: Action[], edit: Edit = DEFAULT_EDIT, more = {}) =>
  applyActions(edit, actions, { ...facts, ...more });
const isKept = (edit: Edit, startMs: number, endMs: number) =>
  keptShare(clipsOf(edit.clips, DURATION), { startMs, endMs });

describe("what the AI can do to a video", () => {
  it("finds what was said, whatever its capitals and punctuation", () => {
    expect(findWords(words, "the pricing")).toEqual([
      { startMs: 2500, endMs: 3400 },
      { startMs: 9500, endMs: 10_400 },
    ]);
    expect(findWords(words, "THE PRICING PAGE!")).toEqual([{ startMs: 2500, endMs: 3900 }]);
    expect(findWords(words, "refunds")).toEqual([]);
    expect(findWords(words, " … ")).toEqual([]);
  });

  it("cuts words once or everywhere, and moves on to the next when the first is gone", () => {
    const once = run([{ type: "cut_words", text: "the pricing", everywhere: false }]);
    expect(isKept(once.edit, 2500, 3400)).toBe(0);
    expect(isKept(once.edit, 9500, 10_400)).toBe(1);
    const again = run([{ type: "cut_words", text: "the pricing", everywhere: false }], once.edit);
    expect(isKept(again.edit, 9500, 10_400)).toBe(0);
    const all = run([{ type: "cut_words", text: "the pricing", everywhere: true }]);
    expect(all.done).toEqual(["Cut “the pricing” 2 times"]);
  });

  it("cuts fillers and pauses, using the sound when it has been measured", () => {
    const { edit, done } = run([
      { type: "remove_fillers" },
      { type: "remove_silences", pace: "natural" },
    ]);
    expect(done).toEqual(["Cut 2 filler words", "Cut 2 pauses"]);
    expect(isKept(edit, 1000, 1400)).toBe(0);
    expect(isKept(edit, 5000, 8000)).toBe(0);
    expect(isKept(edit, 3000, 3400)).toBe(1);

    const measured = run([{ type: "remove_silences", pace: "fast" }], DEFAULT_EDIT, {
      silences: () => [{ startMs: 15_000, endMs: 16_000 }],
    });
    expect(measured.done).toEqual(["Cut 1 pause"]);
    expect(isKept(measured.edit, 5000, 8000)).toBe(1);
  });

  it("measures pauses at the start, middle and end", () => {
    expect(pausesBetween(words, DURATION, "natural")).toEqual([
      { startMs: 4150, endMs: 8750 },
      { startMs: 11_650, endMs: DURATION },
    ]);
    expect(pausesBetween([], DURATION, "natural")).toEqual([]);
    const late = [{ text: "Hi", startMs: 3000, endMs: 3400 }];
    expect(pausesBetween(late, 4000, "natural")).toEqual([{ startMs: 0, endMs: 2750 }]);
  });

  it("keeps one part, brings a stretch back, and restores everything", () => {
    const kept = run([{ type: "keep_only", from: 2, to: 6 }]);
    expect(totalLength(clipsOf(kept.edit.clips, DURATION))).toBe(4000);
    const back = run([{ type: "restore", from: 6, to: 8 }], kept.edit);
    expect(isKept(back.edit, 2000, 8000)).toBe(1);
    expect(run([{ type: "restore_all" }], back.edit).edit.clips).toEqual([]);
  });

  it("speeds up part of the video and leaves the rest alone", () => {
    const { edit } = run([{ type: "speed", from: 5, to: 10, speed: 2 }]);
    expect(edit.clips.map(({ startMs, endMs, speed }) => [startMs, endMs, speed])).toEqual([
      [0, 5000, 1],
      [5000, 10_000, 2],
      [10_000, DURATION, 1],
    ]);
    expect(new Set(edit.clips.map(({ id }) => id)).size).toBe(3);
    expect(run([{ type: "speed", from: null, to: null, speed: 99 }]).edit.clips[0].speed).toBe(8);
  });

  it("replaces zooms and layouts it would overlap", () => {
    const zoom = { type: "zoom", x: 0.2, y: 2, scale: 9 } as const;
    const { edit } = run([
      { ...zoom, from: 1, to: 5 },
      { ...zoom, from: 4, to: 8 },
      { type: "layout", layout: "camera", from: 0, to: 10 },
      { type: "layout", layout: "split", from: 4, to: 6 },
    ]);
    expect(edit.zooms).toHaveLength(1);
    expect(edit.zooms[0]).toMatchObject({ startMs: 4000, endMs: 8000, y: 1, scale: 4.5 });
    expect(edit.scenes.map((scene) => [scene.layout, scene.startMs, scene.endMs])).toEqual([
      ["camera", 0, 4000],
      ["split", 4000, 6000],
      ["camera", 6000, 10_000],
    ]);
  });

  it("restyles the video, and every result can be saved", () => {
    const { edit, done, skipped } = run([
      { type: "wallpaper", id: "dunes-night" },
      { type: "background_color", color: "#FA0" },
      { type: "background_gradient", start: "#112233", end: "445566" },
      { type: "frame", padding: 0.5, roundness: null, shadow: 1, window: "browser" },
      { type: "camera", corner: "top-left", size: "large", shape: "blimp", mirrored: null },
      { type: "shape", aspect: "vertical" },
      { type: "subtitles", on: true, style: "bold", position: null },
      { type: "text", text: "Pricing", from: 2, to: 5 },
      { type: "volume", level: 0 },
    ]);
    expect(skipped).toEqual([]);
    expect(done).toHaveLength(9);
    expect(editSchema.safeParse(edit).success).toBe(true);
    expect(edit.background).toEqual({
      type: "gradient",
      from: "#112233",
      to: "#445566",
      angle: 135,
    });
    expect(edit.frame.padding).toBeCloseTo(0.1);
    expect(edit.frame.radius).toBe(DEFAULT_EDIT.frame.radius);
    expect(edit.captions).toMatchObject({ isOn: true, style: "bold", position: "bottom" });
    expect(edit.sound).toEqual({ volume: 1, isMuted: true });
  });

  it("changes the camera's effects one at a time", () => {
    const none = { room: null, filter: null, light: null, soften: null, from: null, to: null };
    const { edit, done, skipped } = run([
      { type: "camera_effects", ...none, room: "blur" },
      { type: "camera_effects", ...none, filter: "warm", light: 7 },
      { type: "camera_effects", ...none },
    ]);
    expect(edit.camera.effects).toEqual({
      room: { type: "blur", amount: 0.75 },
      filter: "warm",
      light: 1,
      soften: 0,
    });
    expect(done).toEqual([
      "Changed the camera's effects: a blurred room",
      "Changed the camera's effects: warm filter, light 100%",
    ]);
    expect(skipped).toHaveLength(1);
    const swapped = run([{ type: "camera_effects", ...none, room: "dunes-night" }], edit);
    expect(swapped.edit.camera.effects.room).toEqual({ type: "wallpaper", id: "dunes-night" });
  });

  it("changes the camera's effects for a part, and leaves the rest", () => {
    const none = { room: null, filter: null, light: null, soften: null, from: null, to: null };
    const { edit, done } = run([
      { type: "camera_effects", ...none, filter: "warm" },
      { type: "camera_effects", ...none, room: "blur", from: 2, to: 10 },
      { type: "camera_effects", ...none, filter: "mono", from: 4, to: 6 },
    ]);
    expect(edit.camera.effects).toMatchObject({ filter: "warm", room: { type: "real" } });
    expect(
      edit.effectParts.map(({ startMs, endMs, effects }) => [
        startMs,
        endMs,
        effects.filter,
        effects.room.type,
      ]),
    ).toEqual([
      [2000, 4000, "warm", "blur"],
      [4000, 6000, "mono", "blur"],
      [6000, 10000, "warm", "blur"],
    ]);
    expect(new Set(edit.effectParts.map(({ id }) => id)).size).toBe(3);
    expect(done[1]).toBe("Changed the camera's effects: a blurred room, at 0:02–0:10");
    // A change to the whole video reaches the parts too, and keeps what makes them different.
    const lit = run([{ type: "camera_effects", ...none, light: 0.5 }], edit).edit;
    expect(lit.effectParts.map(({ effects }) => effects.light)).toEqual([0.5, 0.5, 0.5]);
    expect(lit.effectParts[1].effects.filter).toBe("mono");
  });

  it("says why it couldn't do something, and still does the rest", () => {
    const { edit, done, skipped } = run(
      [
        { type: "cut_words", text: "refund policy", everywhere: true },
        { type: "auto_zoom" },
        { type: "keep_only", from: 90, to: 95 },
        { type: "background_color", color: "reddish" },
        { type: "camera", corner: "top-left", size: null, shape: null, mirrored: null },
        { type: "shape", aspect: "square" },
      ],
      DEFAULT_EDIT,
      { hasCamera: false },
    );
    expect(done).toEqual(["Made the video square"]);
    expect(skipped).toHaveLength(5);
    expect(skipped[0]).toBe("“refund policy” isn't in the script.");
    expect(edit).toEqual({ ...DEFAULT_EDIT, aspect: "square" });
  });

  it("never cuts the whole video", () => {
    const { edit, skipped } = run([{ type: "cut", from: 0, to: 20 }]);
    expect(edit).toBe(DEFAULT_EDIT);
    expect(skipped).toEqual(["That would cut the whole video, so it was left alone."]);
  });
});

/* The server's side of the chat */

vi.mock("server-only", () => ({}));
let userId: string | null = "owner";
vi.mock("@/server/owner", () => ({ requireOwnerId: async () => userId }));
vi.mock("@/server/accounts", () => ({}));
vi.mock("@/server/recordings", () => ({}));
vi.mock("next/server", () => ({}));
vi.mock("@/server/teams", () => ({
  canEdit: async (recording: StoredRecording, id: string) => recording.ownerId === id,
}));
vi.mock("@/server/store", () => ({
  store: {
    findRecording: async () => ({
      id: "abcdefghijkl",
      ownerId: "owner",
      kind: "video",
      title: "Pricing",
      durationMs: DURATION,
      tracks: { screen: {} },
      ai: { status: "ready", words, transcript: [{ startMs: 500, endMs: 3900, text: "So this" }] },
    }),
  },
}));

type Schema = { [key: string]: unknown };
/** Every object in a JSON schema, however deep. */
function objectsIn(value: unknown): Schema[] {
  if (Array.isArray(value)) return value.flatMap(objectsIn);
  if (!value || typeof value !== "object") return [];
  const inside = Object.values(value).flatMap(objectsIn);
  return "properties" in value ? [value as Schema, ...inside] : inside;
}

describe("asking the AI in Studio", () => {
  const input = {
    messages: [{ role: "user" as const, text: "make it square" }],
    edit: DEFAULT_EDIT,
    timeMs: 0,
  };
  const answer = { reply: "It's square now.", actions: [{ type: "shape", aspect: "square" }] };
  let bodies: { model: string; response_format: Schema; messages: Schema[] }[];
  let replies: (() => Response)[];
  const say = (content: unknown) =>
    Response.json({
      id: "1",
      object: "chat.completion",
      created: 1,
      model: "m",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: JSON.stringify(content) },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  const full = () =>
    Response.json(
      { error: { message: "Rate limit", type: "tokens" } },
      { status: 429, headers: { "retry-after-ms": "1" } },
    );

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("GROQ_API_KEY", "test-key");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    userId = "owner";
    bodies = [];
    replies = [() => say(answer)];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return (replies[bodies.length - 1] ?? replies.at(-1)!)();
    });
    return () => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    };
  });
  const ask = async () => (await import("@/server/assistant")).askAssistant("abcdefghijkl", input);

  it("sends the video and the question, and returns edits", async () => {
    expect(await ask()).toEqual(answer);
    const sent = JSON.stringify(bodies[0].messages);
    expect(sent).toContain("[0:00] So this");
    expect(sent).toContain("make it square");
  });

  it("describes the actions in the way Groq's strict mode needs", async () => {
    await ask();
    const { strict, schema } = bodies[0].response_format.json_schema as Schema;
    expect(strict).toBe(true);
    const objects = objectsIn(schema);
    expect(objects.length).toBeGreaterThan(15);
    for (const object of objects) {
      expect(object.additionalProperties).toBe(false);
      expect(object.required).toEqual(Object.keys(object.properties as object));
    }
    expect(JSON.stringify(schema)).not.toMatch(/"(oneOf|const|minimum|maximum|pattern)"/);
  });

  it("uses the backup model when the first is at its limit", async () => {
    replies = [full, () => say(answer)];
    expect(await ask()).toEqual(answer);
    expect(bodies.map(({ model }) => model)).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  });

  it("says to wait a minute when both models are at their limit", async () => {
    replies = [full];
    await expect(ask()).rejects.toMatchObject({
      status: 429,
      message: expect.stringContaining("Give it a minute"),
    });
  });

  it("says when the models are blocked in the Groq account", async () => {
    replies = [() => Response.json({ error: { message: "blocked", type: "x" } }, { status: 403 })];
    await expect(ask()).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining("Groq account"),
    });
  });

  it("refuses someone who can't edit the video, without asking the AI", async () => {
    userId = "stranger";
    await expect(ask()).rejects.toMatchObject({ status: 403 });
    expect(bodies).toHaveLength(0);
  });
});

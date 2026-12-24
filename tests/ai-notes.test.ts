import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredRecording } from "@/server/store";

vi.mock("server-only", () => ({}));

/** Work the server does after answering, so a test can wait for it. */
let later: Promise<unknown> = Promise.resolve();
vi.mock("next/server", () => ({
  after: (work: () => Promise<unknown>) => {
    later = work();
  },
}));

let recording: StoredRecording;
let audio: ArrayBuffer | null = null;
vi.mock("@/server/accounts", () => ({
  storageFor: async () => ({
    saveImage: async (_key: string, body: ArrayBuffer) => {
      audio = body;
    },
    open: async () =>
      audio && new Response(audio, { headers: { "content-type": "audio/webm;codecs=opus" } }),
  }),
}));
vi.mock("@/server/recordings", () => ({
  findOwnedOrThrow: async () => recording,
  hasDefaultTitle: () => true,
  storageKey: (id: string, name: string) => `${id}/${name}`,
}));
vi.mock("@/server/store", () => ({
  store: {
    findRecording: async () => recording,
    updateRecording: async (_id: string, changes: Partial<StoredRecording>) => {
      recording = { ...recording, ...changes };
    },
  },
}));

const SPOKEN = ["This", "is", "the", "new", "revenue", "page", "for", "January"];
const speech = {
  task: "transcribe",
  language: "english",
  duration: 4,
  text: SPOKEN.join(" "),
  words: SPOKEN.map((word, index) => ({ word, start: index * 0.5, end: index * 0.5 + 0.4 })),
  x_groq: { id: "req_1" },
};
const notes = {
  title: "The new revenue page",
  summary: "Shows the new revenue page. It is ready for January.",
  chapters: [
    { atSeconds: 0, title: "Overview" },
    { atSeconds: 2, title: "January" },
  ],
};
const chat = {
  id: "chat_1",
  object: "chat.completion",
  created: 1,
  model: "openai/gpt-oss-120b",
  choices: [
    {
      index: 0,
      message: { role: "assistant", content: JSON.stringify(notes) },
      finish_reason: "stop",
    },
  ],
  usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
};

const requests: { url: string; init: RequestInit }[] = [];
let speechReply: (model: string) => Response;
let chatReply: (model: string) => Response;

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GROQ_API_KEY", "test-key");
  requests.length = 0;
  audio = null;
  speechReply = () => Response.json(speech);
  chatReply = () => Response.json(chat);
  recording = {
    id: "rec1",
    kind: "video",
    status: "ready",
    title: "Recording",
    durationMs: 4000,
  } as StoredRecording;
  vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit) => {
    requests.push({ url: String(url), init });
    return init.body instanceof FormData
      ? speechReply(String(init.body.get("model")))
      : chatReply(JSON.parse(String(init.body)).model);
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function makeNotes() {
  const { startNotes } = await import("@/server/ai");
  // The first bytes of a WebM file, which is how its type is recognised.
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
  await startNotes("rec1", webm.buffer, "audio/webm");
  await later;
}

describe("AI notes on Groq", () => {
  it("asks for word timings and saves the transcript, title, summary and chapters", async () => {
    await makeNotes();

    expect(requests.map(({ url }) => url)).toEqual([
      "https://api.groq.com/openai/v1/audio/transcriptions",
      "https://api.groq.com/openai/v1/chat/completions",
    ]);
    const form = requests[0].init.body as FormData;
    expect(form.get("model")).toBe("whisper-large-v3");
    expect(form.get("response_format")).toBe("verbose_json");
    expect(form.getAll("timestamp_granularities[]")).toEqual(["word"]);
    expect((form.get("file") as File).name).toMatch(/\.webm$/);

    expect(recording.title).toBe("The new revenue page");
    expect(recording.ai).toMatchObject({ status: "ready", summary: notes.summary });
    expect(recording.ai?.words?.map(({ text }) => text)).toEqual(SPOKEN);
    expect(recording.ai?.words?.[4]).toEqual({ text: "revenue", startMs: 2000, endMs: 2400 });
    expect(recording.ai?.chapters).toEqual([
      { atMs: 0, title: "Overview" },
      { atMs: 2000, title: "January" },
    ]);
  });

  it("keeps the word timings when Groq sends an empty list of segments too", async () => {
    speechReply = () => Response.json({ ...speech, segments: [] });
    await makeNotes();
    expect(recording.ai?.words?.[4]).toEqual({ text: "revenue", startMs: 2000, endMs: 2400 });
  });

  it("moves to the backup models when the first ones have run out for the day", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const outOfRoom = () =>
      Response.json(
        { error: { message: "Rate limit reached", type: "requests" } },
        { status: 429 },
      );
    const asked: string[] = [];
    speechReply = (model) => {
      asked.push(model);
      return model === "whisper-large-v3" ? outOfRoom() : Response.json(speech);
    };
    chatReply = (model) => {
      asked.push(model);
      return model === "openai/gpt-oss-120b" ? outOfRoom() : Response.json(chat);
    };
    await makeNotes();

    expect(asked).toEqual([
      "whisper-large-v3",
      "whisper-large-v3-turbo",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
    ]);
    expect(recording.ai?.status).toBe("ready");
    expect(recording.title).toBe("The new revenue page");
  });

  it("keeps the script when the models that write the summary are blocked", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    chatReply = () =>
      Response.json({ error: { message: "The model is blocked", type: "x" } }, { status: 403 });
    await makeNotes();

    expect(recording.ai).toMatchObject({ status: "ready", chapters: [], summary: undefined });
    expect(recording.ai?.words?.map(({ text }) => text)).toEqual(SPOKEN);
    expect(recording.title).toBe("Recording");
    expect(logged.mock.calls[0].join(" ")).toContain("403");
  });

  it("marks the notes as failed when Groq refuses, without writing the speech to the logs", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    speechReply = () =>
      Response.json({ error: { message: "Invalid API key", type: "auth" } }, { status: 401 });
    await makeNotes();

    expect(recording.ai).toEqual({ status: "failed" });
    expect(logged).toHaveBeenCalledOnce();
    // Only plain text is logged. An error object would bring the request, and the audio, with it.
    expect(logged.mock.calls[0].every((part) => typeof part === "string")).toBe(true);
    expect(logged.mock.calls[0].join(" ")).toContain("401");
  });
});

import "server-only";
import { createGroq } from "@ai-sdk/groq";
import { generateText, Output, transcribe, type LanguageModel, type TranscriptionModel } from "ai";
import { after } from "next/server";
import { z } from "zod";
import type { AiNotes } from "@/lib/recording";
import { toTranscriptLines, transcriptForModel } from "@/lib/transcript";
import { spreadWords } from "@/lib/words";
import { HttpError } from "./http";
import { findOwnedOrThrow, hasDefaultTitle, storageKey } from "./recordings";
import { storageFor } from "./accounts";
import { store } from "./store";

/**
 * AI notes for a recording: a transcript, a better title, a summary and chapters. With a Groq key
 * they're made on Groq, whose free plan covers a small site. Without one they go through Vercel
 * AI Gateway, which needs a key on your own computer and none on Vercel.
 */
const groqKey = process.env.GROQ_API_KEY?.trim();
export const isAiOn = Boolean(
  groqKey || process.env.AI_GATEWAY_API_KEY?.trim() || process.env.VERCEL,
);

/** On your own computer it says what to do about it. Visitors can't, so they just hear it's off. */
export function requireAi() {
  if (isAiOn) return;
  throw new HttpError(
    503,
    process.env.NODE_ENV === "development"
      ? "AI is off here. Add GROQ_API_KEY to .env.local and restart Blimp."
      : "AI isn't switched on for this site.",
  );
}

/**
 * Whisper returns timings, which chapters and the clickable transcript need. Reading a transcript
 * and naming its parts needs only a small, quick model. Groq limits each model separately, so the
 * second of each pair takes over when the first has run out for the day.
 */
export function pickModels(): { speech: TranscriptionModel[]; writing: LanguageModel[] } {
  if (!groqKey) {
    return { speech: ["openai/whisper-1"], writing: ["anthropic/claude-haiku-5.5"] };
  }
  const groq = createGroq({ apiKey: groqKey });
  return {
    speech: [groq.transcription("whisper-large-v3"), groq.transcription("whisper-large-v3-turbo")],
    writing: [groq("openai/gpt-oss-120b"), groq("openai/gpt-oss-20b")],
  };
}

/** Groq's own reply, for the word timings the SDK leaves out when Groq also lists segments. */
const timedReply = z.object({
  body: z.object({
    words: z.array(z.object({ word: z.string(), start: z.number(), end: z.number() })).min(1),
  }),
});

/** The speech in timed pieces: words where the model gives them, or longer stretches. */
function timedPieces({
  text,
  segments,
  durationInSeconds,
  responses,
}: Pick<
  Awaited<ReturnType<typeof transcribe>>,
  "text" | "segments" | "durationInSeconds" | "responses"
>) {
  const reply = timedReply.safeParse(responses[0]);
  if (reply.success) {
    return reply.data.body.words.map(({ word, start, end }) => ({
      text: word,
      startSecond: start,
      endSecond: end,
    }));
  }
  if (segments.length > 0) return segments;
  return [{ text, startSecond: 0, endSecond: durationInSeconds ?? 0 }];
}

/** Runs the work with each model in turn until one manages it. Only the last is worth retrying. */
export async function withBackup<Model, Result>(
  models: readonly Model[],
  work: (model: Model, maxRetries: number) => Promise<Result>,
): Promise<Result> {
  const [model, ...backups] = models;
  if (backups.length === 0) return work(model, 2);
  try {
    return await work(model, 0);
  } catch (error) {
    console.warn("AI notes are trying the backup model:", describeFailure(error));
    return withBackup(backups, work);
  }
}

/** What went wrong, without the request: that holds what the person said. */
export function describeFailure(error: unknown) {
  if (!(error instanceof Error)) return "Unknown error";
  const status = "statusCode" in error ? ` (${String(error.statusCode)})` : "";
  return `${error.name}${status}: ${error.message.slice(0, 300)}`;
}

const notesSchema = z.object({
  title: z.string().describe("A specific title of at most 60 characters, in sentence case"),
  summary: z.string().describe("Two to four plain sentences on what the video shows and why"),
  chapters: z
    .array(
      z.object({
        atSeconds: z.number().describe("Where the chapter starts, copied from a transcript line"),
        title: z.string().describe("At most 40 characters"),
      }),
    )
    .describe("Empty for short videos with one topic. Otherwise 2 to 8, the first at 0"),
});

const INSTRUCTIONS = `You write the notes shown under a screen recording that someone is sharing with their team.
You get the transcript of what they said, one line per stretch of speech, each starting with its time.
Write in the speaker's language. Describe what the video shows; never invent details that aren't in the transcript.
The title names the actual subject (for example "Fixing the checkout tax bug"), never "Screen recording" or a date.
Chapters mark where the topic changes, start at line times from the transcript, and are in order.`;

/** Saves the speech and starts the notes. The work carries on after the response is sent. */
export async function startNotes(id: string, audio: ArrayBuffer | null, mimeType: string) {
  const recording = await findOwnedOrThrow(id);
  requireAi();
  if (recording.kind !== "video" || recording.status !== "ready") {
    throw new HttpError(409, "Notes can only be made once the video is saved.");
  }
  if (audio)
    await (await storageFor(recording)).saveImage(storageKey(id, "audio"), audio, mimeType);
  else if (recording.ai?.status !== "failed") {
    throw new HttpError(409, "There's no speech to write a script from.");
  }

  const working: AiNotes = { status: "working" };
  await store.updateRecording(id, { ai: working });
  after(() => writeNotes(id));
  return working;
}

async function writeNotes(id: string) {
  try {
    const saved = await store.findRecording(id);
    if (!saved) return;
    const file = await (await storageFor(saved)).open(storageKey(id, "audio"), null);
    if (!file) throw new Error("The audio is missing");
    const models = pickModels();
    const audio = new Uint8Array(await file.arrayBuffer());
    const transcript = await withBackup(models.speech, (model, maxRetries) =>
      transcribe({
        model,
        maxRetries,
        audio,
        // Word timings let the owner edit by script, and keep subtitles in step with the voice.
        providerOptions: {
          openai: { timestampGranularities: ["word"] },
          groq: { responseFormat: "verbose_json", timestampGranularities: ["word"] },
        },
      }),
    );

    const pieces = timedPieces(transcript);
    const lines = toTranscriptLines(pieces);
    const words = spreadWords(
      pieces.map(({ text, startSecond, endSecond }) => ({
        text,
        startMs: Math.round(startSecond * 1000),
        endMs: Math.round(endSecond * 1000),
      })),
    );
    if (lines.length === 0 || transcript.text.trim().split(/\s+/).length < 4) {
      await store.updateRecording(id, { ai: { status: "silent" } });
      return;
    }

    // The script is worth having by itself, so it's kept even when the rest can't be written.
    const output = await withBackup(models.writing, async (model, maxRetries) => {
      const written = await generateText({
        model,
        maxRetries,
        providerOptions: { groq: { reasoningEffort: "low" } },
        instructions: INSTRUCTIONS,
        prompt: transcriptForModel(lines),
        output: Output.object({ schema: notesSchema }),
      });
      return written.output;
    }).catch((error: unknown) => {
      console.error("The script was saved without a summary:", describeFailure(error));
      return null;
    });

    const recording = await store.findRecording(id);
    if (!recording) return;
    const lastMs = Math.max(recording.durationMs, lines.at(-1)?.endMs ?? 0);
    const chapters = (output?.chapters ?? [])
      .map((chapter) => ({
        atMs: Math.min(Math.max(0, Math.round(chapter.atSeconds * 1000)), lastMs),
        title: chapter.title.trim().slice(0, 60),
      }))
      .filter((chapter) => chapter.title)
      .sort((a, b) => a.atMs - b.atMs);
    if (chapters[0]) chapters[0].atMs = 0;

    // A title the owner typed themselves is never replaced.
    const keepsOwnTitle = !hasDefaultTitle(recording.title);
    const title = (output?.title ?? "")
      .trim()
      .replace(/^["']|["']$/g, "")
      .slice(0, 120);
    await store.updateRecording(id, {
      ...(!keepsOwnTitle && title && { title }),
      ai: {
        status: "ready",
        summary: output?.summary.trim(),
        chapters: chapters.length > 1 ? chapters : [],
        transcript: lines,
        words,
      },
    });
  } catch (error) {
    console.error("AI notes failed:", describeFailure(error));
    await store.updateRecording(id, { ai: { status: "failed" } }).catch(() => undefined);
  }
}

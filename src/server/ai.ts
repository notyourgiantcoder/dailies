import "server-only";
import { generateText, Output, transcribe } from "ai";
import { after } from "next/server";
import { z } from "zod";
import type { AiNotes } from "@/lib/recording";
import { toTranscriptLines, transcriptForModel } from "@/lib/transcript";
import { spreadWords } from "@/lib/words";
import { HttpError } from "./http";
import { defaultTitle, findOwnedOrThrow, storageKey } from "./recordings";
import { storageFor } from "./accounts";
import { store } from "./store";

/**
 * AI notes for a recording: a transcript, a better title, a summary and chapters. Everything
 * goes through Vercel AI Gateway, which needs a key on your own computer and none on Vercel.
 */
export const isAiOn = Boolean(process.env.AI_GATEWAY_API_KEY?.trim() || process.env.VERCEL);

/** Whisper returns timings, which chapters and the clickable transcript need. */
const TRANSCRIPTION_MODEL = "openai/whisper-1";
/** Small and quick: reading a transcript and naming its parts needs nothing bigger. */
const WRITING_MODEL = "anthropic/claude-haiku-5.5";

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
  if (!isAiOn) throw new HttpError(503, "AI notes aren't switched on for this site.");
  if (recording.kind !== "video" || recording.status !== "ready") {
    throw new HttpError(409, "Notes can only be made once the video is saved.");
  }
  if (audio)
    await (await storageFor(recording)).saveImage(storageKey(id, "audio"), audio, mimeType);
  else if (recording.ai?.status !== "failed") {
    throw new HttpError(409, "There's nothing new to make notes from.");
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
    const file = await (await storageFor(saved)).open(storageKey(id, "audio"));
    if (!file) throw new Error("The audio is missing");
    const transcript = await transcribe({
      model: TRANSCRIPTION_MODEL,
      audio: new Uint8Array(await file.arrayBuffer()),
      // Word timings let the owner edit by script, and keep subtitles in step with the voice.
      providerOptions: { openai: { timestampGranularities: ["word"] } },
    });

    const pieces =
      transcript.segments.length > 0
        ? transcript.segments
        : [{ text: transcript.text, startSecond: 0, endSecond: transcript.durationInSeconds ?? 0 }];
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

    const { output } = await generateText({
      model: WRITING_MODEL,
      instructions: INSTRUCTIONS,
      prompt: transcriptForModel(lines),
      output: Output.object({ schema: notesSchema }),
    });

    const recording = await store.findRecording(id);
    if (!recording) return;
    const lastMs = Math.max(recording.durationMs, lines.at(-1)?.endMs ?? 0);
    const chapters = output.chapters
      .map((chapter) => ({
        atMs: Math.min(Math.max(0, Math.round(chapter.atSeconds * 1000)), lastMs),
        title: chapter.title.trim().slice(0, 60),
      }))
      .filter((chapter) => chapter.title)
      .sort((a, b) => a.atMs - b.atMs);
    if (chapters[0]) chapters[0].atMs = 0;

    // A title the owner typed themselves is never replaced.
    const keepsOwnTitle =
      recording.title !== defaultTitle("Recording", new Date(recording.createdAt));
    const title = output.title
      .trim()
      .replace(/^["']|["']$/g, "")
      .slice(0, 120);
    await store.updateRecording(id, {
      ...(!keepsOwnTitle && title && { title }),
      ai: {
        status: "ready",
        summary: output.summary.trim(),
        chapters: chapters.length > 1 ? chapters : [],
        transcript: lines,
        words,
      },
    });
  } catch (error) {
    console.error("AI notes failed", error);
    await store.updateRecording(id, { ai: { status: "failed" } }).catch(() => undefined);
  }
}

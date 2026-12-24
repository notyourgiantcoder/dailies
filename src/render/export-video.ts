import {
  ALL_FORMATS,
  AudioBufferSink,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Input,
  type InputAudioTrack,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  type WrappedCanvas,
} from "mediabunny";
import { mediaPath } from "@/lib/api";
import type { Clip, Edit } from "@/lib/edit";
import type { Recording, TrackKind } from "@/lib/recording";
import { scriptOf, subtitleWords } from "@/lib/script";
import { toCaptions } from "@/lib/words";
import { clipsOf, keptShare, toSource, totalLength } from "@/lib/timeline";
import type { Picture } from "./background";
import { newCanvas } from "./blur";
import { ExportError } from "./export-error";
import { type Size, stageRatio } from "./geometry";
import { createSceneRenderer, needsMask, planFrame, ratiosOf, type Sources } from "./scene";
import { createPersonSegmenter, usesPerson } from "./segment";
import { stretch } from "./stretch";

/** Loaded only when someone exports, because the video library is large. */

export type VideoFormat = "mp4" | "gif";
export type ExportJob = {
  recording: Recording;
  edit: Edit;
  background?: Picture;
  format: VideoFormat;
  /** Length of the video's shorter side, as in "1080p". */
  shortSide: number;
  framesPerSecond: number;
  signal: AbortSignal;
  /** From 0 to 1. */
  onProgress: (progress: number) => void;
};

export async function exportVideo(job: ExportJob): Promise<Blob> {
  if (!("VideoDecoder" in window)) {
    throw new ExportError("This browser can't export video. Open this page in Chrome or Edge.");
  }
  const { recording, signal } = job;
  await document.fonts.load('650 20px "Instrument Sans Variable"');
  const [screen, camera] = await Promise.all([
    openTrack(recording, "screen", signal),
    openTrack(recording, "camera", signal),
  ]);
  const clips = clipsOf(job.edit.clips, recording.durationMs);
  const length = totalLength(clips);
  const count = Math.max(1, Math.round((length / 1000) * job.framesPerSecond));
  const times = Array.from({ length: count }, (_, i) =>
    toSource(clips, (i * 1000) / job.framesPerSecond),
  );

  const film = { job, times, clips, screen, camera };
  return job.format === "gif" ? makeGif(film) : makeMp4(film);
}

type OpenTrack = Awaited<ReturnType<typeof openTrack>>;
type Film = {
  job: ExportJob;
  /** The source moment shown in each frame. */
  times: number[];
  clips: Clip[];
  screen: OpenTrack;
  camera: OpenTrack;
};

async function openTrack(recording: Recording, kind: TrackKind, signal: AbortSignal) {
  if (!recording.tracks[kind]) return null;
  const response = await fetch(`${mediaPath(recording.id, kind)}?direct`, { signal });
  if (!response.ok) throw new ExportError("The original video couldn't be loaded. Try again.");
  const input = new Input({
    source: new BlobSource(await response.blob()),
    formats: ALL_FORMATS,
  });
  const video = await input.getPrimaryVideoTrack();
  if (!video || !(await video.canDecode())) {
    throw new ExportError("This browser can't read the original video. Try Chrome or Edge.");
  }
  return { video, audio: await input.getPrimaryAudioTrack() };
}

/** Draws each frame in turn onto one canvas, waiting for `onFrame` before the next. */
async function drawFrames(
  { job, times, screen, camera }: Film,
  onFrame: (canvas: OffscreenCanvas, index: number) => Promise<void> | void,
  prepare?: (canvas: OffscreenCanvas) => Promise<void>,
) {
  const { edit, recording, background, signal } = job;
  const offset = recording.cameraOffsetMs;
  const screens = screen && framesAt(screen, times);
  const cameras =
    camera &&
    framesAt(
      camera,
      times.map((ms) => Math.max(0, ms - offset)),
    );
  const raw = {
    screen: screen ? screen.video.displayWidth / screen.video.displayHeight : undefined,
    camera: camera ? camera.video.displayWidth / camera.video.displayHeight : undefined,
  };
  const ratio = stageRatio(
    edit,
    (raw.screen ?? raw.camera ?? 16 / 9) * (edit.crop.width / edit.crop.height),
  );
  const stage = sizeFor(ratio, job.shortSide);
  // GIFs read every pixel back, which is slow from the graphics card.
  const { canvas, ctx } = newCanvas(stage, { willReadFrequently: job.format === "gif" });
  await prepare?.(canvas);

  const draw = createSceneRenderer();
  const kept = clipsOf(edit.clips, recording.durationMs);
  const captions = toCaptions(
    subtitleWords(scriptOf(recording.ai, edit.script), (word) => keptShare(kept, word) >= 0.5),
  );
  const sources: Sources = { background };
  const segmenter =
    camera && usesPerson(edit)
      ? await createPersonSegmenter().catch(() => {
          throw new ExportError(
            "The camera effect couldn't load. Check your connection and try again.",
          );
        })
      : null;
  try {
    for (const [index, timeMs] of times.entries()) {
      signal.throwIfAborted();
      const [screenFrame, cameraFrame] = await Promise.all([screens?.next(), cameras?.next()]);
      // A missing frame repeats the last one, as a player would.
      sources.screen = asPicture(screenFrame?.value) ?? sources.screen;
      sources.camera = asPicture(cameraFrame?.value) ?? sources.camera;
      const known = { ...raw, ...withoutGaps(ratiosOf(sources)) };
      const frame = planFrame(edit, stage, known, timeMs);
      if (segmenter && sources.camera && needsMask(edit, frame)) {
        const { image, width, height } = sources.camera;
        sources.cameraMask = segmenter.maskOf(image, width, height);
      }
      draw(ctx, edit, sources, frame, { captions });
      await onFrame(canvas, index);
      job.onProgress((index + 1) / times.length);
    }
  } finally {
    segmenter?.close();
  }
}

const framesAt = ({ video }: NonNullable<OpenTrack>, times: number[]) =>
  new CanvasSink(video, { poolSize: 3 }).canvasesAtTimestamps(times.map((ms) => ms / 1000));

const asPicture = (frame: WrappedCanvas | null | undefined | void): Picture | undefined =>
  frame
    ? { image: frame.canvas, width: frame.canvas.width, height: frame.canvas.height }
    : undefined;

const withoutGaps = <T extends object>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

/** Video encoders only take even sizes. */
function sizeFor(ratio: number, shortSide: number): Size {
  const even = (value: number) => Math.round(value / 2) * 2;
  return ratio >= 1
    ? { width: even(shortSide * ratio), height: even(shortSide) }
    : { width: even(shortSide), height: even(shortSide / ratio) };
}

async function makeMp4(film: Film): Promise<Blob> {
  const { job, clips } = film;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const audio = film.screen ? film.screen.audio : (film.camera?.audio ?? null);
  const hasSound = audio && !job.edit.sound.isMuted && (await audio.canDecode());
  let picture: CanvasSource;
  let sound: AudioBufferSource | null = null;
  const step = 1 / job.framesPerSecond;

  try {
    await drawFrames(
      film,
      (_canvas, index) => picture.add(index * step, step),
      async (canvas) => {
        const codec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], {
          width: canvas.width,
          height: canvas.height,
          bitrate: QUALITY_HIGH,
        });
        if (!codec) throw new ExportError("This browser can't make a video this big. Try 720p.");
        picture = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH });
        output.addVideoTrack(picture, { frameRate: job.framesPerSecond });

        const audioCodec = hasSound && (await getFirstEncodableAudioCodec(["aac", "opus"]));
        if (audioCodec) {
          sound = new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH });
          output.addAudioTrack(sound);
        }
        await output.start();
        if (audio && sound) await addSound(sound, audio, clips, job);
      },
    );
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  }
  return new Blob([target.buffer!], { type: "video/mp4" });
}

const SOUND_CHUNK_SECONDS = 20;

/** Copies the sound of each kept clip, at its speed and at the chosen volume. */
async function addSound(
  output: AudioBufferSource,
  track: InputAudioTrack,
  clips: Clip[],
  { edit, signal }: ExportJob,
) {
  const sink = new AudioBufferSink(track);
  for (const clip of clips) {
    for (let from = clip.startMs / 1000; from < clip.endMs / 1000; from += SOUND_CHUNK_SECONDS) {
      signal.throwIfAborted();
      const until = Math.min(from + SOUND_CHUNK_SECONDS, clip.endMs / 1000);
      const { channels, sampleRate } = await readSound(sink, track, from, until);
      const samples = stretch(channels, clip.speed, sampleRate);
      const buffer = new AudioBuffer({
        length: samples[0].length,
        numberOfChannels: samples.length,
        sampleRate,
      });
      for (const [index, channel] of samples.entries()) {
        const data = buffer.getChannelData(index);
        for (let i = 0; i < channel.length; i++) data[i] = channel[i] * edit.sound.volume;
      }
      await output.add(buffer);
    }
  }
}

/** One stretch of sound as plain samples. Gaps in the file stay silent, which keeps lips in sync. */
async function readSound(sink: AudioBufferSink, track: InputAudioTrack, from: number, to: number) {
  const { sampleRate, numberOfChannels } = track;
  const length = Math.max(1, Math.round((to - from) * sampleRate));
  const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  for await (const { buffer, timestamp } of sink.buffers(from, to)) {
    const start = Math.round((timestamp - from) * sampleRate);
    for (const [index, channel] of channels.entries()) {
      const data = buffer.getChannelData(Math.min(index, buffer.numberOfChannels - 1));
      const skip = Math.max(0, -start);
      const room = length - Math.max(0, start);
      if (room > 0) channel.set(data.subarray(skip, skip + room), Math.max(0, start));
    }
  }
  return { channels, sampleRate };
}

async function makeGif(film: Film): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const gif = GIFEncoder();
  const delay = Math.round(1000 / film.job.framesPerSecond);
  await drawFrames(film, async (canvas, index) => {
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay });
    // Lets the page repaint its progress and hear a cancel.
    if (index % 4 === 0) await new Promise((resolve) => setTimeout(resolve));
  });
  gif.finish();
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: "image/gif" });
}

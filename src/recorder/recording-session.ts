import { api } from "@/lib/api";
import type { BackdropId } from "@/lib/backdrops";
import type { CameraEffects } from "@/lib/edit";
import { MAX_DURATION_MS, type TrackKind } from "@/lib/recording";
import { TRIAL } from "@/lib/trial";
import { type BackupSession, deleteSession, holdSession, saveChunk, saveSession } from "./backup";
import type { Capture } from "./capture";
import { finishUploads, keepFiles, TrackUploader } from "./track-uploader";

const CHUNK_MS = 1000;
/**
 * Chrome only hands over MP4 data at a keyframe, and by default those are about
 * four seconds apart. Closer keyframes mean a crash loses less.
 */
const KEYFRAME_MS = 1000;
/**
 * Studio takes are sharper and bigger; instant ones are lighter, so their link is ready sooner.
 * Even the high setting keeps a ten-minute screen under the 500 MB a track can upload.
 */
export type Quality = "standard" | "high";

/** What a take starts with, besides what's being recorded. */
export type TakeOptions = {
  quality?: Quality;
  /** Only its owner and their team can open the link. */
  isPrivate?: boolean;
  effects?: CameraEffects;
};
const BITS_PER_SECOND: Record<Quality, Record<TrackKind, number>> = {
  standard: { screen: 3_000_000, camera: 1_000_000 },
  high: { screen: 5_000_000, camera: 2_000_000 },
};

// Newer options that TypeScript's DOM types don't include yet.
type RecorderOptions = MediaRecorderOptions & { videoKeyFrameIntervalDuration?: number };

/** MP4 first because every browser plays it. Firefox can only record WebM. */
const FORMATS = [
  'video/mp4;codecs="avc1.640033,mp4a.40.2"',
  'video/mp4;codecs="avc1.640033,opus"',
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

function pickFormat() {
  const format = FORMATS.find((type) => MediaRecorder.isTypeSupported(type));
  if (!format) throw new Error("This browser can't record video. Try the latest Chrome.");
  return format;
}

type TrackRecorder = { kind: TrackKind; recorder: MediaRecorder; uploader: TrackUploader };

const AUDIO_FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];
/** Low, because it is only for reading the words: ten minutes comes to about 2 MB. */
const AUDIO_BITS_PER_SECOND = 24_000;

/** Records the speech on its own, small enough to send for AI notes. */
function recordSpeech(capture: Capture) {
  const track = Object.values(capture.streams)
    .flatMap((stream) => stream?.getAudioTracks() ?? [])
    .at(0);
  const mimeType = AUDIO_FORMATS.find((type) => MediaRecorder.isTypeSupported(type));
  if (!track || !mimeType) return null;
  try {
    return new MediaRecorder(new MediaStream([track]), {
      mimeType,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
    });
  } catch {
    return null;
  }
}

/**
 * One recording from first frame to saved link. The screen and camera are
 * recorded as separate files, which is what lets Studio move the camera later.
 * Each chunk goes two ways at once: to the local backup and to the uploader.
 */
export class RecordingSession {
  private readonly releaseLock: () => void;
  private recordedMs = 0;
  private resumedAt: number | null = null;
  private backupWrites: Promise<unknown> = Promise.resolve();
  private limitTimer: ReturnType<typeof setInterval> | undefined;
  private readonly speechChunks: Blob[] = [];

  private constructor(
    readonly backup: BackupSession,
    private readonly tracks: TrackRecorder[],
    private readonly speech: MediaRecorder | null,
    /** Free videos stop sooner than ones saved to the person's own storage. */
    readonly limitMs: number,
  ) {
    this.releaseLock = holdSession(backup.id);
    speech?.addEventListener("dataavailable", ({ data }) => {
      if (data.size > 0) this.speechChunks.push(data);
    });
  }

  /** Creates the recording on the server first, so its link exists before frame one. */
  static async create(
    capture: Capture,
    backdrop: BackdropId,
    { quality = "standard", isPrivate, effects }: TakeOptions = {},
  ) {
    const mimeType = pickFormat();
    const kinds = Object.keys(capture.streams) as TrackKind[];
    const { id, expiresAt } = await api.createRecording({
      tracks: Object.fromEntries(kinds.map((kind) => [kind, mimeType])),
      backdrop,
      isPrivate,
      effects: capture.streams.camera && effects,
    });
    // A free video lives in Blimp's own small space, so it's kept short and light.
    const isFree = Boolean(expiresAt);
    if (isFree) quality = "standard";

    const tracks = kinds.map((kind) => {
      const options: RecorderOptions = {
        mimeType,
        videoBitsPerSecond: BITS_PER_SECOND[quality][kind],
        audioBitsPerSecond: 128_000,
        videoKeyFrameIntervalDuration: KEYFRAME_MS,
      };
      return {
        kind,
        uploader: new TrackUploader(id, kind),
        recorder: new MediaRecorder(capture.streams[kind]!, options),
      };
    });
    return new RecordingSession(
      { id, tracks: kinds, startedAt: Date.now(), durationMs: 0, cameraOffsetMs: 0 },
      tracks,
      recordSpeech(capture),
      isFree ? TRIAL.maxMs : MAX_DURATION_MS,
    );
  }

  /** The speech alone, for AI notes. Null when nothing was said into a microphone. */
  get speechFile() {
    if (this.speechChunks.length === 0 || !this.speech) return null;
    return new Blob(this.speechChunks, { type: this.speech.mimeType.split(";")[0] });
  }

  get id() {
    return this.backup.id;
  }

  get hasStarted() {
    return this.resumedAt !== null || this.recordedMs > 0;
  }

  get elapsedMs() {
    return this.recordedMs + (this.resumedAt === null ? 0 : performance.now() - this.resumedAt);
  }

  async start(onLimitReached: () => void) {
    const startTimes: Partial<Record<TrackKind, number>> = {};
    const started = this.tracks.map(({ kind, recorder, uploader }) => {
      recorder.addEventListener("dataavailable", ({ data }) => {
        if (data.size === 0) return;
        uploader.push(data);
        this.backup.durationMs = this.elapsedMs;
        this.saveToBackup(() => saveChunk({ ...this.backup }, kind, data));
      });
      return new Promise<void>((resolve) => {
        recorder.addEventListener("start", () => {
          startTimes[kind] = performance.now();
          resolve();
        });
      });
    });

    for (const { recorder } of this.tracks) recorder.start(CHUNK_MS);
    this.speech?.start();
    this.resumedAt = performance.now();
    await Promise.all(started);

    const { screen, camera } = startTimes;
    if (screen !== undefined && camera !== undefined) this.backup.cameraOffsetMs = camera - screen;
    this.saveToBackup(() => saveSession({ ...this.backup }));

    this.limitTimer = setInterval(() => {
      if (this.elapsedMs >= this.limitMs - CHUNK_MS) onLimitReached();
    }, CHUNK_MS);
  }

  pause() {
    if (this.resumedAt === null) return;
    for (const { recorder } of this.tracks) recorder.pause();
    if (this.speech?.state === "recording") this.speech.pause();
    this.recordedMs = this.elapsedMs;
    this.resumedAt = null;
  }

  resume() {
    if (this.resumedAt !== null) return;
    for (const { recorder } of this.tracks) recorder.resume();
    if (this.speech?.state === "paused") this.speech.resume();
    this.resumedAt = performance.now();
  }

  /** Stops recording. Everything is in the local backup once this resolves. */
  async stop() {
    clearInterval(this.limitTimer);
    this.recordedMs = this.elapsedMs;
    this.resumedAt = null;
    this.backup.durationMs = Math.min(this.recordedMs, this.limitMs);
    await Promise.all(
      [...this.tracks.map(({ recorder }) => recorder), ...(this.speech ? [this.speech] : [])].map(
        (recorder) => {
          if (recorder.state === "inactive") return;
          const stopped = new Promise((resolve) => recorder.addEventListener("stop", resolve));
          recorder.stop();
          return stopped;
        },
      ),
    );
    this.saveToBackup(() => saveSession({ ...this.backup }));
    await this.backupWrites;
  }

  /** Finishes the upload. On failure the backup stays, ready for `rescueSession`. */
  async save() {
    const uploaders = this.tracks.map(({ uploader }) => uploader);
    try {
      await api.completeRecording(this.id, {
        parts: await finishUploads(uploaders, this.backup.durationMs),
        durationMs: this.backup.durationMs,
        cameraOffsetMs: this.backup.cameraOffsetMs,
      });
      await keepFiles(this.id, uploaders);
      await deleteSession(this.id).catch(() => undefined);
    } finally {
      this.releaseLock();
    }
  }

  async discard() {
    await this.stop();
    await Promise.all(
      this.tracks.map(({ uploader }) =>
        uploader.finish(this.backup.durationMs).catch(() => undefined),
      ),
    );
    this.releaseLock();
    await deleteSession(this.id).catch(() => undefined);
    await api.deleteRecording(this.id);
  }

  /** Private windows can refuse storage. Recording carries on without a backup. */
  private saveToBackup(write: () => Promise<unknown>) {
    this.backupWrites = this.backupWrites.then(write).catch(() => undefined);
  }
}

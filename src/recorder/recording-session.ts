import { api } from "@/lib/api";
import type { BackdropId } from "@/lib/backdrops";
import { MAX_DURATION_MS, type TrackKind } from "@/lib/recording";
import { type BackupSession, deleteSession, holdSession, saveChunk, saveSession } from "./backup";
import type { Capture } from "./capture";
import { finishUploads, TrackUploader } from "./track-uploader";

const CHUNK_MS = 1000;
/**
 * Chrome only hands over MP4 data at a keyframe, and by default those are about
 * four seconds apart. Closer keyframes mean a crash loses less.
 */
const KEYFRAME_MS = 1000;
const BITS_PER_SECOND: Record<TrackKind, number> = { screen: 3_000_000, camera: 1_000_000 };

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

  private constructor(
    readonly backup: BackupSession,
    private readonly tracks: TrackRecorder[],
  ) {
    this.releaseLock = holdSession(backup.id);
  }

  /** Creates the recording on the server first, so its link exists before frame one. */
  static async create(capture: Capture, backdrop: BackdropId) {
    const mimeType = pickFormat();
    const kinds = Object.keys(capture.streams) as TrackKind[];
    const { id } = await api.createRecording({
      tracks: Object.fromEntries(kinds.map((kind) => [kind, mimeType])),
      backdrop,
    });

    const tracks = kinds.map((kind) => {
      const options: RecorderOptions = {
        mimeType,
        videoBitsPerSecond: BITS_PER_SECOND[kind],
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
    );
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
    this.resumedAt = performance.now();
    await Promise.all(started);

    const { screen, camera } = startTimes;
    if (screen !== undefined && camera !== undefined) this.backup.cameraOffsetMs = camera - screen;
    this.saveToBackup(() => saveSession({ ...this.backup }));

    this.limitTimer = setInterval(() => {
      if (this.elapsedMs >= MAX_DURATION_MS - CHUNK_MS) onLimitReached();
    }, CHUNK_MS);
  }

  pause() {
    if (this.resumedAt === null) return;
    for (const { recorder } of this.tracks) recorder.pause();
    this.recordedMs = this.elapsedMs;
    this.resumedAt = null;
  }

  resume() {
    if (this.resumedAt !== null) return;
    for (const { recorder } of this.tracks) recorder.resume();
    this.resumedAt = performance.now();
  }

  /** Stops recording. Everything is in the local backup once this resolves. */
  async stop() {
    clearInterval(this.limitTimer);
    this.recordedMs = this.elapsedMs;
    this.resumedAt = null;
    this.backup.durationMs = Math.min(this.recordedMs, MAX_DURATION_MS);
    await Promise.all(
      this.tracks.map(({ recorder }) => {
        if (recorder.state === "inactive") return;
        const stopped = new Promise((resolve) => recorder.addEventListener("stop", resolve));
        recorder.stop();
        return stopped;
      }),
    );
    this.saveToBackup(() => saveSession({ ...this.backup }));
    await this.backupWrites;
  }

  /** Finishes the upload. On failure the backup stays, ready for `rescueSession`. */
  async save() {
    try {
      await api.completeRecording(this.id, {
        parts: await finishUploads(this.tracks.map(({ uploader }) => uploader)),
        durationMs: this.backup.durationMs,
        cameraOffsetMs: this.backup.cameraOffsetMs,
      });
      await deleteSession(this.id).catch(() => undefined);
    } finally {
      this.releaseLock();
    }
  }

  async discard() {
    await this.stop();
    await Promise.all(this.tracks.map(({ uploader }) => uploader.finish().catch(() => undefined)));
    this.releaseLock();
    await deleteSession(this.id).catch(() => undefined);
    await api.deleteRecording(this.id);
  }

  /** Private windows can refuse storage. Recording carries on without a backup. */
  private saveToBackup(write: () => Promise<unknown>) {
    this.backupWrites = this.backupWrites.then(write).catch(() => undefined);
  }
}

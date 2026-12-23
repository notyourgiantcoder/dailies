import { clamp, type Range } from "@/lib/timeline";

export type PlaybackState = {
  isPlaying: boolean;
  isWaiting: boolean;
  /** Updated a few times a second. Use `onFrame` for anything that must be smooth. */
  timeMs: number;
  rate: number;
  isMuted: boolean;
};

const STATE_STEP_MS = 200;
const DRIFT_TO_NUDGE = 0.04;
const DRIFT_TO_JUMP = 0.3;

/**
 * Plays the screen and camera files as if they were one video. The main video
 * has the sound and sets the time; the camera is steered to match it.
 */
export class Playback {
  private main: HTMLVideoElement | null = null;
  private camera: HTMLVideoElement | null = null;
  private range: Range;
  private frameRequest = 0;
  private state: PlaybackState = {
    isPlaying: false,
    isWaiting: false,
    timeMs: 0,
    rate: 1,
    isMuted: false,
  };
  private readonly stateListeners = new Set<() => void>();
  private readonly frameListeners = new Set<(timeMs: number) => void>();

  constructor(
    range: Range,
    /** How long after the main video the camera began. */
    private readonly cameraOffsetMs: number,
  ) {
    this.range = range;
    this.state.timeMs = range.startMs;
  }

  /** Connects the video elements. Returns a function that disconnects them. */
  attach(main: HTMLVideoElement, camera: HTMLVideoElement | null) {
    this.main = main;
    this.camera = camera;
    const listeners = new AbortController();
    const on = (name: string, handler: () => void) =>
      main.addEventListener(name, handler, { signal: listeners.signal });

    on("play", () => {
      this.update({ isPlaying: true });
      this.runFrames();
    });
    on("pause", () => {
      this.camera?.pause();
      this.update({ isPlaying: false, isWaiting: false });
    });
    on("waiting", () => {
      this.camera?.pause();
      this.update({ isWaiting: true });
    });
    on("playing", () => this.update({ isWaiting: false }));
    on("ended", () => this.update({ isPlaying: false }));
    this.seek(this.state.timeMs);

    return () => {
      listeners.abort();
      cancelAnimationFrame(this.frameRequest);
      main.pause();
      this.main = null;
      this.camera = null;
    };
  }

  subscribe = (listener: () => void) => {
    this.stateListeners.add(listener);
    return () => void this.stateListeners.delete(listener);
  };

  getState = () => this.state;

  /** Calls back on every painted frame while playing, and once on each seek. */
  onFrame(listener: (timeMs: number) => void) {
    this.frameListeners.add(listener);
    listener(this.state.timeMs);
    return () => void this.frameListeners.delete(listener);
  }

  setRange(range: Range) {
    if (range.startMs === this.range.startMs && range.endMs === this.range.endMs) return;
    this.range = range;
    const inside = clamp(this.state.timeMs, range.startMs, range.endMs);
    if (inside !== this.state.timeMs) this.seek(inside);
  }

  toggle = () => {
    if (this.state.isPlaying) this.main?.pause();
    else void this.play();
  };

  async play() {
    if (!this.main) return;
    if (this.state.timeMs >= this.range.endMs - 50) this.seek(this.range.startMs);
    // Rejects if something pauses it again straight away, which is harmless.
    await this.main.play().catch(() => undefined);
  }

  pause = () => this.main?.pause();

  seek = (timeMs: number) => {
    const target = clamp(timeMs, this.range.startMs, this.range.endMs);
    if (this.main) this.main.currentTime = target / 1000;
    if (this.camera) this.camera.currentTime = Math.max(0, (target - this.cameraOffsetMs) / 1000);
    this.update({ timeMs: target });
    this.emitFrame(target);
  };

  skip = (deltaMs: number) => this.seek((this.main?.currentTime ?? 0) * 1000 + deltaMs);

  setRate = (rate: number) => {
    if (this.main) this.main.playbackRate = rate;
    this.update({ rate });
  };

  toggleMuted = () => {
    if (!this.main) return;
    this.main.muted = !this.main.muted;
    this.update({ isMuted: this.main.muted });
  };

  private runFrames() {
    cancelAnimationFrame(this.frameRequest);
    const tick = () => {
      if (!this.main || this.main.paused) return;
      const timeMs = this.main.currentTime * 1000;
      if (timeMs >= this.range.endMs) {
        this.main.pause();
        this.seek(this.range.endMs);
        return;
      }
      this.steerCamera(timeMs);
      this.emitFrame(timeMs);
      if (Math.abs(timeMs - this.state.timeMs) >= STATE_STEP_MS) this.update({ timeMs });
      this.frameRequest = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Small drift is fixed by speeding up or slowing down slightly; large drift jumps. */
  private steerCamera(timeMs: number) {
    const camera = this.camera;
    if (!camera) return;
    const target = (timeMs - this.cameraOffsetMs) / 1000;
    if (target < 0 || camera.ended) {
      camera.pause();
      return;
    }
    if (camera.paused && !this.state.isWaiting) void camera.play().catch(() => undefined);

    const drift = target - camera.currentTime;
    if (Math.abs(drift) > DRIFT_TO_JUMP) camera.currentTime = target;
    const nudge = Math.abs(drift) > DRIFT_TO_NUDGE ? Math.sign(drift) * 0.08 : 0;
    const rate = this.state.rate * (1 + nudge);
    if (camera.playbackRate !== rate) camera.playbackRate = rate;
  }

  private emitFrame(timeMs: number) {
    for (const listener of this.frameListeners) listener(timeMs);
  }

  private update(changes: Partial<PlaybackState>) {
    this.state = { ...this.state, ...changes };
    for (const listener of this.stateListeners) listener();
  }
}

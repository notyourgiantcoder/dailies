import type { Clip, Edit } from "@/lib/edit";
import { clamp, clipFrom, nearestKept, toSource, totalLength, toWatched } from "@/lib/timeline";

export type PlaybackState = {
  isPlaying: boolean;
  isWaiting: boolean;
  /** Source time. Updated a few times a second. Use `onFrame` for anything that must be smooth. */
  timeMs: number;
  rate: number;
  isMuted: boolean;
};

const STATE_STEP_MS = 200;
const DRIFT_TO_NUDGE = 0.04;
const DRIFT_TO_JUMP = 0.3;

/**
 * Plays the screen and camera files as if they were one edited video, skipping
 * cuts and changing speed on the way. The main video has the sound and sets the
 * time; the camera is steered to match it. All times here are source times.
 */
export class Playback {
  private main: HTMLVideoElement | null = null;
  private camera: HTMLVideoElement | null = null;
  private clips: Clip[];
  private sound: Edit["sound"] = { volume: 1, isMuted: false };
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
    clips: Clip[],
    /** How long after the main video the camera began. */
    private readonly cameraOffsetMs: number,
  ) {
    this.clips = clips;
    this.state.timeMs = clips[0].startMs;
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
    // A paused video shows its new picture a moment after it is moved.
    for (const video of [main, camera]) {
      for (const name of ["seeked", "loadeddata"]) {
        video?.addEventListener(name, () => this.emitFrame(this.state.timeMs), {
          signal: listeners.signal,
        });
      }
    }
    // The file can arrive after the place was chosen, and then starts from zero.
    for (const video of [main, camera]) {
      video?.addEventListener("loadedmetadata", () => this.seek(this.state.timeMs), {
        signal: listeners.signal,
      });
    }
    this.applySound();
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

  setClips(clips: Clip[]) {
    this.clips = clips;
    const kept = nearestKept(clips, this.state.timeMs);
    if (kept !== this.state.timeMs) this.seek(kept);
  }

  setSound(sound: Edit["sound"]) {
    this.sound = sound;
    this.applySound();
  }

  toggle = () => {
    if (this.state.isPlaying) this.main?.pause();
    else void this.play();
  };

  async play() {
    if (!this.main) return;
    if (this.state.timeMs >= this.endMs - 50) this.seek(this.clips[0].startMs);
    // Rejects if something pauses it again straight away, which is harmless.
    await this.main.play().catch(() => undefined);
  }

  pause = () => this.main?.pause();

  seek = (timeMs: number) => {
    const target = nearestKept(this.clips, timeMs);
    if (this.main) this.main.currentTime = target / 1000;
    if (this.camera) this.camera.currentTime = Math.max(0, (target - this.cameraOffsetMs) / 1000);
    this.update({ timeMs: target });
    this.emitFrame(target);
  };

  /** Skips by watched time, so a jump never lands in something that was cut. */
  skip = (deltaMs: number) => {
    const watched = toWatched(this.clips, this.state.timeMs) + deltaMs;
    this.seek(toSource(this.clips, clamp(watched, 0, totalLength(this.clips))));
  };

  setRate = (rate: number) => {
    this.update({ rate });
    this.applyRate(this.state.timeMs);
  };

  toggleMuted = () => {
    this.update({ isMuted: !this.state.isMuted });
    this.applySound();
  };

  private get endMs() {
    return this.clips[this.clips.length - 1].endMs;
  }

  private applySound() {
    if (!this.main) return;
    this.main.muted = this.state.isMuted || this.sound.isMuted;
    this.main.volume = this.sound.volume;
  }

  private applyRate(timeMs: number) {
    const rate = this.state.rate * (clipFrom(this.clips, timeMs)?.speed ?? 1);
    if (this.main && this.main.playbackRate !== rate) this.main.playbackRate = rate;
    return rate;
  }

  private runFrames() {
    cancelAnimationFrame(this.frameRequest);
    const tick = () => {
      if (!this.main || this.main.paused) return;
      const timeMs = this.main.currentTime * 1000;
      const clip = clipFrom(this.clips, timeMs);
      if (!clip) {
        this.main.pause();
        this.seek(this.endMs);
        return;
      }
      if (timeMs < clip.startMs - 1) {
        this.seek(clip.startMs);
        this.frameRequest = requestAnimationFrame(tick);
        return;
      }
      this.steerCamera(timeMs, this.applyRate(timeMs));
      this.emitFrame(timeMs);
      if (Math.abs(timeMs - this.state.timeMs) >= STATE_STEP_MS) this.update({ timeMs });
      this.frameRequest = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Small drift is fixed by speeding up or slowing down slightly; large drift jumps. */
  private steerCamera(timeMs: number, mainRate: number) {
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
    const rate = mainRate * (1 + nudge);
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

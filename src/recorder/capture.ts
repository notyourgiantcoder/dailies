import type { TrackKind } from "@/lib/recording";

export type CaptureOptions = {
  screen: boolean;
  camera: boolean;
  microphone: boolean;
  cameraId?: string;
  microphoneId?: string;
};

export type Capture = {
  /** One stream per video file. The first track also carries all the sound. */
  streams: Partial<Record<TrackKind, MediaStream>>;
  /** Whole-screen sharing also captures the floating camera, which the UI warns about. */
  sharesWholeScreen: boolean;
  /** Loudness from 0 to 1, or null when no sound is being recorded. */
  readLevel: (() => number) | null;
  stop: () => void;
};

/** A failure we can explain. `cancelled` means the person simply changed their mind. */
export class CaptureError extends Error {
  constructor(
    message: string,
    readonly cancelled = false,
  ) {
    super(message);
  }
}

// Newer options that TypeScript's DOM types don't include yet.
type DisplayOptions = DisplayMediaStreamOptions & {
  selfBrowserSurface?: "include" | "exclude";
  surfaceSwitching?: "include" | "exclude";
  systemAudio?: "include" | "exclude";
  controller?: FocusController;
};

/** Chrome and Edge's CaptureController, which decides who has focus after the picker. */
type FocusController = {
  setFocusBehavior(behavior: "focus-captured-surface" | "no-focus-change"): void;
};
declare global {
  interface Window {
    CaptureController?: new () => FocusController;
  }
}

/**
 * `focusShared` is asked as soon as something is picked. True brings the shared window or tab to
 * the front, like a desktop recorder; false keeps this page in front, for when its controls are
 * the only way to stop. Left out, the browser decides.
 */
export type ScreenOptions = { withSound?: boolean; focusShared?: () => Promise<boolean> };

export const canShareScreen = () =>
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);

export async function openScreen({ withSound = true, focusShared }: ScreenOptions = {}) {
  const controller = focusShared && window.CaptureController && new window.CaptureController();
  const options: DisplayOptions = {
    video: {
      displaySurface: "window",
      width: { max: 2560 },
      height: { max: 1440 },
      frameRate: { ideal: 30, max: 30 },
    },
    audio: withSound,
    selfBrowserSurface: "exclude",
    surfaceSwitching: "include",
    systemAudio: withSound ? "include" : "exclude",
    controller: controller || undefined,
  };
  const stream = await navigator.mediaDevices
    .getDisplayMedia(options)
    .catch((error: DOMException) => {
      throw error.name === "NotAllowedError"
        ? new CaptureError("Screen sharing was cancelled.", true)
        : new CaptureError(
            "Your screen couldn't be captured. Try sharing a window or tab instead.",
          );
    });
  if (controller && focusShared) {
    // The browser only takes this in the first moment after the picker closes.
    const focus = await focusShared();
    try {
      controller.setFocusBehavior(focus ? "focus-captured-surface" : "no-focus-change");
    } catch {
      // A whole screen has nothing to bring forward.
    }
  }
  return stream;
}

export const cameraConstraints = (cameraId?: string): MediaTrackConstraints => ({
  deviceId: cameraId ? { exact: cameraId } : undefined,
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30 },
});

function openDevices({ camera, microphone, cameraId, microphoneId }: CaptureOptions) {
  return navigator.mediaDevices
    .getUserMedia({
      video: camera && cameraConstraints(cameraId),
      audio: microphone && {
        deviceId: microphoneId ? { exact: microphoneId } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
      },
    })
    .catch((error: DOMException) => {
      const names = [camera && "camera", microphone && "microphone"].filter(Boolean).join(" and ");
      if (error.name === "NotAllowedError") {
        throw new CaptureError(
          `Allow ${names} access in your browser's address bar, then try again.`,
        );
      }
      if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
        throw new CaptureError(`No ${names} found. Plug one in or turn it off here.`);
      }
      throw new CaptureError(`Your ${names} is busy in another app. Close it and try again.`);
    });
}

/** Mixes the microphone and shared-tab sound into one track, and measures it. */
function mixAudio(streams: MediaStream[]) {
  const withSound = streams.filter((stream) => stream.getAudioTracks().length > 0);
  if (withSound.length === 0) return null;

  const context = new AudioContext();
  void context.resume();
  const output = context.createMediaStreamDestination();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  for (const stream of withSound) {
    const source = context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    source.connect(output);
    source.connect(analyser);
  }

  const samples = new Float32Array(analyser.fftSize);
  return {
    track: output.stream.getAudioTracks()[0],
    readLevel() {
      analyser.getFloatTimeDomainData(samples);
      const power = samples.reduce((sum, value) => sum + value * value, 0) / samples.length;
      return Math.min(1, Math.sqrt(power) * 5);
    },
    // React may stop a capture twice while developing, and a closed context refuses a second close.
    close: () => {
      if (context.state !== "closed") void context.close().catch(() => undefined);
    },
  };
}

export async function openCapture(
  options: CaptureOptions,
  screenOptions?: ScreenOptions,
): Promise<Capture> {
  const opened: MediaStream[] = [];
  try {
    // The screen goes first: browsers only show that picker right after a click.
    const screen = options.screen ? await openScreen(screenOptions) : null;
    if (screen) opened.push(screen);
    const devices = options.camera || options.microphone ? await openDevices(options) : null;
    if (devices) opened.push(devices);

    const audio = mixAudio(opened);
    const sound = audio ? [audio.track] : [];
    const cameraTracks = devices?.getVideoTracks() ?? [];

    const streams: Capture["streams"] = {};
    if (screen) streams.screen = new MediaStream([...screen.getVideoTracks(), ...sound]);
    if (cameraTracks.length > 0) {
      streams.camera = new MediaStream([...cameraTracks, ...(screen ? [] : sound)]);
    }

    return {
      streams,
      sharesWholeScreen: screen?.getVideoTracks()[0]?.getSettings().displaySurface === "monitor",
      readLevel: audio?.readLevel ?? null,
      stop() {
        for (const stream of opened) for (const track of stream.getTracks()) track.stop();
        audio?.close();
      },
    };
  } catch (error) {
    for (const stream of opened) for (const track of stream.getTracks()) track.stop();
    throw error;
  }
}

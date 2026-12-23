"use client";

import {
  Camera,
  CameraOff,
  Library,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PanelBottom,
  PanelTop,
  Video,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";
import { BackdropPicker } from "@/components/ui/backdrop-picker";
import { Button, ButtonLink } from "@/components/ui/button";
import { Segments } from "@/components/editor/controls";
import { ScreenshotSetup } from "@/components/screenshot/screenshot-setup";
import { Choices, type Option } from "@/components/ui/choices";
import { copyLinkOnStop } from "@/components/ui/copy-link";
import { Room } from "@/components/ui/room";
import { sharePath } from "@/lib/api";
import { type BackdropId, DEFAULT_BACKDROP } from "@/lib/backdrops";
import { canShareScreen, type CaptureOptions } from "@/recorder/capture";
import { type RecorderState, useRecorder } from "@/recorder/use-recorder";
import { FloatingWindow, useFloatingWindow } from "./floating-window";
import { LiveVideo } from "./live-video";
import {
  BarControls,
  type ControlsProps,
  FloatingControls,
  NotchControls,
} from "./recording-controls";
import { RescueNotice } from "./rescue-notice";
import { SetupPreview } from "./setup-preview";
import { SourceToggle } from "./source-toggle";
import { useCameraPreview, useDevices } from "./use-camera-preview";
import { type ControlStyle, useControlStyle } from "./use-control-style";

const CONTROL_STYLES: Option<ControlStyle>[] = [
  { value: "notch", label: "Notch", icon: <PanelTop /> },
  { value: "bar", label: "Bar", icon: <PanelBottom /> },
];

type Mode = "video" | "screenshot";
const MODES: { value: Mode; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "screenshot", label: "Screenshot" },
];

const neverChanges = () => () => {};
/** False only on phones. The server assumes a computer. */
const useCanShareScreen = () => useSyncExternalStore(neverChanges, canShareScreen, () => true);
const useCanFloat = () =>
  useSyncExternalStore(
    neverChanges,
    () => "documentPictureInPicture" in window,
    () => false,
  );

/** `canSave` is false when a hosted copy has no storage connected. */
export function RecorderPage({
  canSave,
  startWithScreenshot,
}: {
  canSave: boolean;
  startWithScreenshot: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(startWithScreenshot ? "screenshot" : "video");
  const [backdrop, setBackdrop] = useState<BackdropId>(DEFAULT_BACKDROP);
  const [options, setOptions] = useState<CaptureOptions>({
    screen: true,
    camera: true,
    microphone: true,
  });
  const set = (changes: Partial<CaptureOptions>) =>
    setOptions((current) => ({ ...current, ...changes }));

  const openStudio = useCallback((id: string) => router.push(`${sharePath(id)}?studio`), [router]);
  const recorder = useRecorder(openStudio);
  const { state, capture, elapsedMs, recordingId } = recorder;

  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const stop = async () => {
    // Copied first, because browsers only allow it right after a click.
    const copying = recordingId ? copyLinkOnStop(recordingId) : false;
    void recorder.stop();
    setIsLinkCopied(await copying);
  };

  const canScreen = useCanShareScreen();
  const canFloat = useCanFloat();
  const wantsScreen = options.screen && canScreen;
  const isIdle = state.phase === "idle";
  const isLive = state.phase === "recording" || state.phase === "paused";
  const preview = useCameraPreview(options.camera && isIdle && mode === "video", options.cameraId);
  const cameraStream = capture?.streams.camera ?? preview;
  const { cameras, microphones } = useDevices(cameraStream);
  const [controlStyle, setControlStyle] = useControlStyle();
  const { floating, open: openFloating } = useFloatingWindow();

  if (isIdle) {
    return (
      <Room
        actions={
          <ButtonLink href="/library" variant="outline">
            <Library /> Library
          </ButtonLink>
        }
      >
        <main className="mx-auto flex w-full max-w-[min(56rem,calc((100dvh-17rem)*1.78+3.5rem))] min-w-[min(100%,20rem)] flex-1 flex-col items-center justify-center px-4 pb-10 text-center sm:px-7">
          <h1 className="sr-only">Set up your {mode === "video" ? "recording" : "screenshot"}</h1>
          <RescueNotice />
          <div className="mb-5 w-64">
            <Segments name="What to make" options={MODES} value={mode} onChange={setMode} />
          </div>
          {mode === "screenshot" ? (
            <ScreenshotSetup canSave={canSave} canCapture={canScreen} />
          ) : (
            <>
              <div className="mat w-full overflow-hidden">
                <SetupPreview
                  backdrop={backdrop}
                  hasScreen={wantsScreen}
                  hasCamera={options.camera}
                  camera={preview}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <BackdropPicker value={backdrop} onChange={setBackdrop} className="!gap-0.5" />
                  <div className="flex items-center gap-3 text-sm font-medium">
                    Controls
                    <Choices
                      name="Recording controls"
                      options={CONTROL_STYLES}
                      value={controlStyle}
                      onChange={setControlStyle}
                    />
                  </div>
                </div>
              </div>
              <div className="mat mt-7 flex flex-wrap items-center justify-center gap-1 p-1.5">
                <SourceToggle
                  label="Screen"
                  iconOn={<Monitor />}
                  iconOff={<MonitorOff />}
                  isOn={wantsScreen}
                  disabled={!canScreen}
                  onToggle={() => set({ screen: !options.screen })}
                />
                <SourceToggle
                  label="Camera"
                  iconOn={
                    preview ? (
                      <LiveVideo
                        stream={preview}
                        className="-my-1 size-8 -scale-x-100 rounded-lg object-cover"
                      />
                    ) : (
                      <Camera />
                    )
                  }
                  iconOff={<CameraOff />}
                  isOn={options.camera}
                  onToggle={() => set({ camera: !options.camera })}
                  devices={cameras}
                  deviceId={options.cameraId}
                  onDeviceChange={(cameraId) => set({ cameraId })}
                />
                <SourceToggle
                  label="Mic"
                  iconOn={<Mic />}
                  iconOff={<MicOff />}
                  isOn={options.microphone}
                  onToggle={() => set({ microphone: !options.microphone })}
                  devices={microphones}
                  deviceId={options.microphoneId}
                  onDeviceChange={(microphoneId) => set({ microphoneId })}
                />
                <Button
                  variant="solid"
                  className="h-11 px-6 max-sm:w-full sm:ml-1"
                  disabled={!canSave || (!wantsScreen && !options.camera)}
                  onClick={() => recorder.start({ ...options, screen: wantsScreen }, backdrop)}
                >
                  <Video /> Start recording
                </Button>
              </div>
              <p
                role={state.error ? "alert" : undefined}
                className={`mt-4 max-w-md ${state.error ? "font-medium" : "text-sm text-soft"}`}
              >
                {state.error ??
                  (canSave
                    ? "Your camera and screen stay separate, so nothing here is final."
                    : "Recording isn't switched on for this site yet. Its video storage still needs connecting.")}
              </p>
            </>
          )}
        </main>
      </Room>
    );
  }

  const controls: ControlsProps = {
    state,
    elapsedMs,
    recordingId,
    camera: capture?.streams.camera,
    readLevel: capture?.readLevel,
    onPause: recorder.pause,
    onResume: recorder.resume,
    onStop: stop,
    onDiscard: recorder.discard,
    onRetry: recorder.retrySave,
    onFloat: canFloat && !floating ? () => openFloating(controlStyle) : undefined,
    onChangeStyle: setControlStyle,
  };

  return (
    <Room hideBarOnPhones={controlStyle === "notch"}>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-32 sm:px-7">
        <div className="relative w-full max-w-[min(64rem,calc((100dvh-15rem)*1.75))] min-w-[min(100%,20rem)]">
          <Screen
            state={state}
            isLinkCopied={isLinkCopied}
            stream={capture && !capture.sharesWholeScreen ? capture.streams.screen : undefined}
          />
          {cameraStream && (
            <div className="absolute -right-1 -bottom-5 aspect-square w-[34%] overflow-hidden rounded-full border-[5px] border-panel bg-ink sm:right-[4%] sm:-bottom-[7%] sm:w-[25%]">
              <LiveVideo stream={cameraStream} className="size-full -scale-x-100 object-cover" />
            </div>
          )}
        </div>

        {isLive && capture?.sharesWholeScreen && canFloat && (
          <p className="mt-14 max-w-md text-center text-sm">
            You&apos;re sharing your whole screen, so floating controls would show up in the video.
          </p>
        )}
      </main>

      {controlStyle === "notch" ? <NotchControls {...controls} /> : <BarControls {...controls} />}
      {floating && isLive && (
        <FloatingWindow target={floating}>
          <FloatingControls {...controls} style={controlStyle} />
        </FloatingWindow>
      )}
    </Room>
  );
}

/** The big panel: the pitch before recording, then a live view of what's captured. */
function Screen({
  state,
  isLinkCopied,
  stream,
}: {
  state: Exclude<RecorderState, { phase: "idle" }>;
  isLinkCopied: boolean;
  stream: MediaStream | undefined;
}) {
  const panel =
    "relative flex aspect-[4/5] w-full flex-col justify-center overflow-hidden mat sm:aspect-[7/4]";
  const headline = "display text-[clamp(2.4rem,7.2vw,6.25rem)]";

  if (state.phase === "countdown") {
    return (
      <div className={`${panel} items-center`}>
        <p
          key={state.secondsLeft}
          aria-live="assertive"
          className="focus-in display text-[clamp(8rem,24vw,18rem)] tabular-nums"
        >
          {state.secondsLeft}
        </p>
      </div>
    );
  }
  if (stream && (state.phase === "recording" || state.phase === "paused")) {
    return (
      <div className={panel}>
        <LiveVideo stream={stream} className="absolute inset-0 size-full object-contain" />
      </div>
    );
  }

  const copy = {
    preparing: { title: "Pick what to share", body: "A window or a tab works best." },
    recording: { title: "You're on", body: "Go to what you want to show. Come back here to stop." },
    paused: { title: "Paused", body: "Nothing is being recorded. Press play to carry on." },
    saving: {
      title: "That's a take",
      body: `${isLinkCopied ? "The link is copied, ready to paste." : "Most of it is already uploaded."} Studio opens next.`,
    },
    failed: {
      title: "Still safe",
      body: "The upload stopped, but your whole recording is saved on this computer. Check your connection and try again.",
    },
  }[state.phase];

  return (
    <div className={`${panel} px-[7%] pb-[14%] sm:pb-[4%]`}>
      <h1 className={`${headline} max-w-[9ch]`}>{copy.title}</h1>
      <p className="mt-[4%] max-w-[34ch] text-[clamp(1rem,1.5vw,1.25rem)] leading-snug text-soft">
        {copy.body}
      </p>
    </div>
  );
}

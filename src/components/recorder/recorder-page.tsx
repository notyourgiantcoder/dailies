"use client";

import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Pause,
  PictureInPicture2,
  Play,
  Square,
  Trash2,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";
import { BackdropPicker } from "@/components/ui/backdrop-picker";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Room } from "@/components/ui/room";
import { sharePath } from "@/lib/api";
import { type BackdropId, DEFAULT_BACKDROP } from "@/lib/backdrops";
import { formatTime } from "@/lib/format";
import { canShareScreen, type CaptureOptions } from "@/recorder/capture";
import { useRecorder } from "@/recorder/use-recorder";
import { FloatingWindow, useFloatingWindow } from "./floating-window";
import { LevelMeter } from "./level-meter";
import { LiveVideo } from "./live-video";
import { RescueNotice } from "./rescue-notice";
import { SourceToggle } from "./source-toggle";
import { useCameraPreview, useDevices } from "./use-camera-preview";

const neverChanges = () => () => {};
/** False only on phones. The server assumes a computer. */
const useCanShareScreen = () => useSyncExternalStore(neverChanges, canShareScreen, () => true);
const useCanFloat = () =>
  useSyncExternalStore(
    neverChanges,
    () => "documentPictureInPicture" in window,
    () => false,
  );

export function RecorderPage() {
  const router = useRouter();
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

  const canScreen = useCanShareScreen();
  const canFloat = useCanFloat();
  const wantsScreen = options.screen && canScreen;
  const isIdle = state.phase === "idle";
  const isLive = state.phase === "recording" || state.phase === "paused";
  const preview = useCameraPreview(options.camera && isIdle, options.cameraId);
  const cameraStream = capture?.streams.camera ?? preview;
  const { cameras, microphones } = useDevices(cameraStream);
  const { floating, open: openFloating } = useFloatingWindow();

  const controls = (
    <>
      <span className="flex items-center gap-2.5 pl-3 text-lg font-semibold tabular-nums">
        <span
          className={`size-3 rounded-full bg-record ${state.phase === "paused" ? "opacity-35" : "animate-pulse"}`}
        />
        {formatTime(elapsedMs)}
      </span>
      {capture?.readLevel && <LevelMeter readLevel={capture.readLevel} />}
      {state.phase === "paused" ? (
        <IconButton label="Resume" onClick={recorder.resume}>
          <Play fill="currentColor" />
        </IconButton>
      ) : (
        <IconButton label="Pause" onClick={recorder.pause}>
          <Pause fill="currentColor" />
        </IconButton>
      )}
      <Button variant="record" onClick={recorder.stop}>
        <Square fill="currentColor" /> Stop
      </Button>
    </>
  );

  return (
    <Room backdrop={backdrop} actions={isIdle && <ButtonLink href="/library">Library</ButtonLink>}>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-8 sm:px-7">
        {isIdle && <RescueNotice />}
        <div className="relative w-full max-w-[min(64rem,calc((100dvh-17rem)*1.75))] min-w-[min(100%,20rem)]">
          <Screen
            state={state}
            stream={capture && !capture.sharesWholeScreen ? capture.streams.screen : undefined}
          />
          {options.camera && (
            <div className="absolute -right-1 -bottom-5 aspect-square w-[34%] overflow-hidden rounded-full border-[5px] border-(--wall) bg-ink text-panel transition-colors duration-700 sm:right-[4%] sm:-bottom-[7%] sm:w-[25%]">
              {cameraStream ? (
                <LiveVideo stream={cameraStream} className="size-full -scale-x-100 object-cover" />
              ) : (
                <UserRound className="absolute inset-0 m-auto size-2/5" strokeWidth={1.5} />
              )}
            </div>
          )}
        </div>

        <div className="mt-12 flex min-h-14 flex-wrap items-center justify-center gap-1 rounded-[1.9rem] bg-panel p-1.5">
          {isIdle && (
            <>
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
                iconOn={<Camera />}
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
                variant="record"
                className="h-11 px-6 max-sm:w-full sm:ml-1"
                disabled={!wantsScreen && !options.camera}
                onClick={() => recorder.start({ ...options, screen: wantsScreen }, backdrop)}
              >
                Start recording
              </Button>
            </>
          )}
          {isLive && (
            <>
              {controls}
              {canFloat && !floating && (
                <Button onClick={openFloating}>
                  <PictureInPicture2 /> Float controls
                </Button>
              )}
              {recordingId && <CopyLinkButton recordingId={recordingId} />}
              <IconButton label="Delete and start over" onClick={recorder.discard}>
                <Trash2 />
              </IconButton>
            </>
          )}
          {state.phase === "countdown" && <Button onClick={recorder.discard}>Cancel</Button>}
          {state.phase === "preparing" && <p className="px-5">Getting ready…</p>}
          {state.phase === "saving" && <p className="px-5">Finishing the upload…</p>}
          {state.phase === "failed" && (
            <Button variant="solid" onClick={recorder.retrySave}>
              Try the upload again
            </Button>
          )}
        </div>

        {isIdle && state.error && (
          <p role="alert" className="mt-4 max-w-md text-center font-medium">
            {state.error}
          </p>
        )}
        {isIdle && !state.error && (
          <BackdropPicker value={backdrop} onChange={setBackdrop} className="mt-5 justify-center max-sm:gap-0" />
        )}
        {isLive && capture?.sharesWholeScreen && canFloat && (
          <p className="mt-4 max-w-md text-center text-sm">
            You&apos;re sharing your whole screen, so floating controls would show up in the video.
          </p>
        )}
      </main>

      {floating && isLive && (
        <FloatingWindow target={floating} backdrop={backdrop}>
          {capture?.streams.camera && (
            <LiveVideo
              stream={capture.streams.camera}
              className="aspect-square min-h-0 flex-1 -scale-x-100 rounded-full object-cover"
            />
          )}
          <div className="mt-3 flex items-center rounded-full bg-panel p-1">{controls}</div>
        </FloatingWindow>
      )}
    </Room>
  );
}

/** The big panel: the pitch before recording, then a live view of what's captured. */
function Screen({
  state,
  stream,
}: {
  state: ReturnType<typeof useRecorder>["state"];
  stream: MediaStream | undefined;
}) {
  const panel =
    "relative flex aspect-[4/5] w-full flex-col justify-center overflow-hidden rounded-[1.75rem] bg-panel sm:aspect-[7/4]";
  const headline = "display text-[clamp(2.4rem,7.2vw,6.25rem)]";

  if (state.phase === "countdown") {
    return (
      <div className={`${panel} items-center`}>
        <p aria-live="assertive" className="display text-[clamp(8rem,24vw,18rem)] tabular-nums">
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
    idle: {
      title: "Record now.\nFix it later.",
      body: "Your screen and camera are saved separately. Move your face, change the backdrop or zoom in, even after you've sent the link.",
    },
    preparing: { title: "Pick what to share", body: "A window or a tab works best." },
    recording: { title: "You're on", body: "Go to what you want to show. Come back here to stop." },
    paused: { title: "Paused", body: "Nothing is being recorded. Press play to carry on." },
    saving: { title: "That's a take", body: "Most of it is already uploaded. Studio opens next." },
    failed: {
      title: "Still safe",
      body: "The upload stopped, but your whole recording is saved on this computer. Check your connection and try again.",
    },
  }[state.phase];

  return (
    <div className={`${panel} px-[7%] pb-[14%] sm:pb-[4%]`}>
      <h1 className={`${headline} whitespace-pre-line`}>{copy.title}</h1>
      <p className="mt-[4%] max-w-[34ch] text-[clamp(1rem,1.5vw,1.25rem)] leading-snug text-soft">
        {copy.body}
      </p>
    </div>
  );
}

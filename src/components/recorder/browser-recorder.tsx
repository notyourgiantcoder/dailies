"use client";

import {
  Aperture,
  AppWindow,
  ArrowRight,
  Camera,
  CameraOff,
  Clapperboard,
  Crop,
  HardDrive,
  Library,
  Lock,
  Mic,
  Monitor,
  MousePointerClick,
  Square,
  PictureInPicture2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/button";
import { DesktopCallout, type DesktopFeature, LockBadge } from "@/components/ui/desktop-only";
import { Room } from "@/components/ui/room";
import { sharePath } from "@/lib/api";
import { DEFAULT_BACKDROP } from "@/lib/backdrops";
import { TRIAL } from "@/lib/trial";
import { canShareScreen } from "@/recorder/capture";
import { type RecorderState, useRecorder } from "@/recorder/use-recorder";
import { LiveVideo } from "./live-video";
import { BarControls, type ControlsProps } from "./recording-controls";
import { RescueNotice } from "./rescue-notice";
import { DeviceRow, MicLevel } from "./setup-parts";
import { useCameraPreview, useDevices } from "./use-camera-preview";
import { useRecordingMode } from "./use-recording-mode";

type Source = "screen" | "camera";
type Mode = "instant" | "studio";

const MODES: { value: Mode; label: string; icon: ReactNode; note: string }[] = [
  {
    value: "instant",
    label: "Instant",
    icon: <Zap />,
    note: "Stop, and your link is ready to share.",
  },
  {
    value: "studio",
    label: "Studio",
    icon: <Clapperboard />,
    note: "Recorded sharper. The editor opens when you stop.",
  },
];

const neverChanges = () => () => {};
/** False only on phones. The server assumes a computer. */
const useCanShareScreen = () => useSyncExternalStore(neverChanges, canShareScreen, () => true);

/**
 * Recording in the browser: your screen, a window or a tab, with your camera and microphone,
 * saved to your own storage like the app's, or kept by Blimp for a while until there is some.
 * What only the app can do is shown, locked, with the download one click away.
 */
export function BrowserRecorder({
  storageLabel,
  canRecordFree,
  hasAi,
}: {
  /** Where recordings will be saved, or null when no storage is connected yet. */
  storageLabel: string | null;
  /** False while free videos are paused, so storage comes first. */
  canRecordFree: boolean;
  hasAi: boolean;
}) {
  const router = useRouter();
  const [savedMode, setSavedMode] = useRecordingMode();
  // The app's Screenshot mode doesn't exist here, so it reads as Studio.
  const mode: Mode = savedMode === "instant" ? "instant" : "studio";
  const [source, setSource] = useState<Source>("screen");
  const [camera, setCamera] = useState(true);
  const [cameraId, setCameraId] = useState<string>();
  const [microphone, setMicrophone] = useState(true);
  const [microphoneId, setMicrophoneId] = useState<string>();
  const [locked, setLocked] = useState<DesktopFeature | null>(null);

  const finish = useCallback(
    (id: string) => {
      if (mode === "studio") return router.push(`${sharePath(id)}?studio`);
      // Copying can fail once the click that stopped is long past; the page has a copy button.
      void navigator.clipboard
        ?.writeText(new URL(sharePath(id), location.origin).href)
        .catch(() => undefined);
      router.push(sharePath(id));
    },
    [mode, router],
  );
  const recorder = useRecorder(finish, { writesNotes: hasAi });
  const { state, capture, elapsedMs, recordingId } = recorder;

  const canScreen = useCanShareScreen();
  const recordsScreen = source === "screen" && canScreen;
  const isIdle = state.phase === "idle";
  const preview = useCameraPreview(camera && isIdle, cameraId);
  const { cameras, microphones } = useDevices(preview);
  const needsStorage = !storageLabel && !canRecordFree;
  const canStart = (recordsScreen || camera) && isIdle && !needsStorage;
  const isFree = !storageLabel;

  const start = () =>
    recorder.start(
      { screen: recordsScreen, camera, cameraId, microphone, microphoneId },
      DEFAULT_BACKDROP,
      { quality: mode === "studio" ? "high" : "standard" },
    );

  if (!isIdle) {
    const controls: ControlsProps = {
      state,
      elapsedMs,
      recordingId,
      camera: capture?.streams.camera,
      readLevel: capture?.readLevel,
      onPause: recorder.pause,
      onResume: recorder.resume,
      onStop: () => void recorder.stop(),
      onDiscard: () => void recorder.discard(),
      onRetry: () => void recorder.retrySave(),
      onChangeStyle: () => setLocked("floating"),
    };
    return (
      <Room>
        <main className="flex flex-1 flex-col items-center justify-center px-4 pb-32 sm:px-7">
          <div className="relative w-full max-w-[min(64rem,calc((100dvh-15rem)*1.75))] min-w-[min(100%,20rem)]">
            <LiveScreen
              state={state}
              stream={capture && !capture.sharesWholeScreen ? capture.streams.screen : undefined}
              mode={mode}
            />
            {capture?.streams.camera && (
              <div className="absolute -right-1 -bottom-5 aspect-square w-[30%] overflow-hidden rounded-full border-[5px] border-panel bg-ink shadow-xl sm:right-[4%] sm:-bottom-[7%] sm:w-[22%]">
                <LiveVideo
                  stream={capture.streams.camera}
                  className="size-full -scale-x-100 object-cover"
                />
              </div>
            )}
          </div>
          {isFree && (state.phase === "recording" || state.phase === "paused") && (
            <p className="mt-10 rounded-full bg-panel/80 px-3 py-1 text-xs text-soft tabular-nums">
              Free recording · {formatLeft(TRIAL.maxMs - elapsedMs)} left
            </p>
          )}
          {locked === "floating" && (
            <div className="mt-14 w-full max-w-sm">
              <DesktopCallout feature="floating" onClose={() => setLocked(null)} />
            </div>
          )}
        </main>
        <BarControls {...controls} />
        {capture?.streams.screen && (
          <GoRecordOverlay key={recordingId} isRecording={state.phase === "recording"} />
        )}
      </Room>
    );
  }

  const lock = (feature: DesktopFeature) => setLocked(feature);

  return (
    <Room
      actions={
        <ButtonLink href="/library" variant="outline">
          <Library /> Library
        </ButtonLink>
      }
    >
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-5 px-4 pb-12 sm:px-7 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
        <h1 className="sr-only">Record in your browser</h1>
        <div className="grid gap-4">
          <RescueNotice />
          <SetupPreview
            source={recordsScreen ? "screen" : "camera"}
            hasCamera={camera}
            stream={preview}
          />
          <p className="text-center text-sm text-soft">
            {recordsScreen
              ? "When you start, your browser asks which screen, window or tab to share."
              : "Just you, filling the frame."}
          </p>
        </div>

        <section aria-label="Recording setup" className="kit kit-light mat grid gap-2.5 p-3">
          <div role="radiogroup" aria-label="Mode" className="segmented grid grid-cols-3">
            {MODES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                title={option.note}
                onClick={() => setSavedMode(option.value)}
              >
                {option.icon}
                {option.label}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={false}
              onClick={() => lock("screenshot")}
              className="relative"
            >
              <Aperture />
              Shot
              <LockDot />
            </button>
          </div>

          <div role="radiogroup" aria-label="What to record" className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              role="radio"
              aria-checked={source === "screen"}
              disabled={!canScreen}
              onClick={() => setSource("screen")}
              className="source-tile disabled:opacity-40"
            >
              <Monitor />
              Screen
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={source === "camera"}
              onClick={() => {
                setSource("camera");
                setCamera(true);
              }}
              className="source-tile"
            >
              <Camera />
              Camera
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={false}
              onClick={() => lock("area")}
              className="source-tile relative"
            >
              <Crop />
              Area
              <LockDot />
            </button>
          </div>

          <div className="card grid">
            <DeviceRow
              label="Camera"
              icon={camera ? <Camera /> : <CameraOff />}
              isOn={camera}
              disabled={source === "camera"}
              onToggle={() => setCamera(!camera)}
              devices={cameras}
              deviceId={cameraId}
              onDevice={setCameraId}
            />
            <DeviceRow
              label="Microphone"
              icon={<Mic />}
              isOn={microphone}
              onToggle={() => setMicrophone(!microphone)}
              devices={microphones}
              deviceId={microphoneId}
              onDevice={setMicrophoneId}
            >
              <MicLevel deviceId={microphoneId} active={microphone && isIdle} />
            </DeviceRow>
          </div>

          <div className="card grid">
            <LockedRow
              icon={<MousePointerClick />}
              label="Zoom that follows your cursor"
              onClick={() => lock("autoZoom")}
            />
            <LockedRow
              icon={<PictureInPicture2 />}
              label="Floating bubble and notch"
              onClick={() => lock("floating")}
            />
          </div>

          {locked && <DesktopCallout feature={locked} onClose={() => setLocked(null)} />}

          {state.error && (
            <p
              role="alert"
              className="rounded-xl bg-live/15 px-3 py-2 text-sm font-medium text-[#c4283a]"
            >
              {state.error}
            </p>
          )}
          {needsStorage ? <StorageNote /> : isFree && <FreeNote />}
          <button
            type="button"
            disabled={!canStart}
            onClick={() => void start()}
            className="start-button"
          >
            <span className="size-3 rounded-full bg-live shadow-[0_0_0_3px_rgb(255_255_255/0.9)]" />
            Start recording
          </button>
          <p className="-mt-1 text-center text-xs text-soft">
            {MODES.find((option) => option.value === mode)?.note}
          </p>
          {storageLabel && (
            <p className="flex items-center justify-center gap-1.5 text-xs text-soft">
              <HardDrive className="size-3.5" /> Saves to {storageLabel}
            </p>
          )}
        </section>
      </main>
    </Room>
  );
}

const FREE_MINUTES = TRIAL.maxMs / 60_000;

const formatLeft = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** While free videos are paused: where to connect storage, so recording can start. */
function StorageNote() {
  return (
    <div className="rounded-2xl border border-accent/15 bg-accent/[0.07] px-4 py-3 text-left text-[13px] leading-relaxed text-ink/85">
      <p className="font-semibold text-ink">Connect storage to record</p>
      <p className="mt-1">
        Blimp saves videos to storage you own. Free recordings without it are paused for now.{" "}
        <Link
          href="/settings/storage"
          className="font-semibold text-accent-strong underline underline-offset-2"
        >
          Connect Google Drive or a storage bucket
        </Link>
        , then come back here.
      </p>
    </div>
  );
}

/** Says kindly what a free recording is, and how to keep it. */
function FreeNote() {
  return (
    <div className="rounded-2xl border border-accent/15 bg-accent/[0.07] px-4 py-3 text-left text-[13px] leading-relaxed text-ink/85">
      <p className="font-semibold text-ink">Go ahead and record, no setup needed</p>
      <p className="mt-1">
        Until you connect your own storage, we&apos;ll gladly look after up to {TRIAL.maxVideos}{" "}
        videos of {FREE_MINUTES} minutes each for {TRIAL.days} days, then tidy them away. To keep
        them for good,{" "}
        <Link
          href="/settings/storage"
          className="font-semibold text-accent-strong underline underline-offset-2"
        >
          connect Google Drive or a storage bucket
        </Link>{" "}
        here or in the{" "}
        <Link
          href="/#desktop"
          className="font-semibold text-accent-strong underline underline-offset-2"
        >
          Blimp app
        </Link>
        , and they&apos;ll move there on their own.
      </p>
    </div>
  );
}

function LockDot() {
  return <Lock className="absolute top-1 right-1 size-3 text-accent" strokeWidth={2.6} />;
}

function LockedRow({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 items-center gap-2.5 pr-3 pl-1.5 text-left transition-colors hover:bg-[var(--kit-tile-hover)]"
    >
      <span className="row-icon text-soft">{icon}</span>
      <span className="flex-1 truncate text-sm font-medium text-soft">{label}</span>
      <LockBadge />
    </button>
  );
}

/** What the video will look like: a screen with you in a bubble, or just you. */
function SetupPreview({
  source,
  hasCamera,
  stream,
}: {
  source: Source;
  hasCamera: boolean;
  /** Null until the camera has been allowed. */
  stream: MediaStream | null;
}) {
  const face = stream ? (
    <LiveVideo stream={stream} className="size-full -scale-x-100 object-cover" />
  ) : (
    <span className="grid size-full place-items-center bg-[#2a2c33] text-white/60">
      <Camera className="size-[30%]" />
    </span>
  );
  return (
    <div className="mat relative aspect-video w-full overflow-hidden bg-[radial-gradient(120%_90%_at_0%_0%,#f3fbe2,transparent_60%),linear-gradient(135deg,#c9ec8f,#5aa812)] p-[5%]">
      {source === "screen" ? (
        <>
          <div className="grid size-full grid-rows-[auto_1fr] overflow-hidden rounded-[0.9rem] bg-white/92 shadow-[0_24px_60px_-24px_rgb(42_29_92/0.6)]">
            <div className="flex items-center gap-1.5 border-b border-black/5 px-3 py-2">
              <span className="size-2 rounded-full bg-black/12" />
              <span className="size-2 rounded-full bg-black/12" />
              <span className="size-2 rounded-full bg-black/12" />
            </div>
            <div className="grid place-items-center px-6 text-center">
              <div>
                <Monitor className="mx-auto size-10 text-accent/70" />
                <p className="mt-2 font-semibold">Your screen, window or tab</p>
                <p className="mt-1 text-sm text-soft">You&apos;ll pick it when you start.</p>
              </div>
            </div>
          </div>
          {hasCamera && (
            <div className="absolute right-[4%] bottom-[6%] aspect-square w-[22%] overflow-hidden rounded-full border-4 border-white shadow-[0_14px_40px_-12px_rgb(42_29_92/0.7)]">
              {face}
            </div>
          )}
        </>
      ) : (
        <div className="size-full overflow-hidden rounded-[0.9rem] shadow-[0_24px_60px_-24px_rgb(42_29_92/0.6)]">
          {face}
        </div>
      )}
    </div>
  );
}

/** The big panel while recording: the countdown, then what's being captured. */
/**
 * Once the take starts, says plainly where to go next: off to what's being shown, then back
 * here to stop. Goes away on its own the moment they leave this tab.
 */
function GoRecordOverlay({ isRecording }: { isRecording: boolean }) {
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    if (!isOpen) return;
    const leave = () => {
      if (document.visibilityState === "hidden") setIsOpen(false);
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, [isOpen]);
  if (!isOpen || !isRecording) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="go-record-title"
      className="fixed inset-0 z-40 grid place-items-center bg-ink/45 px-4 backdrop-blur-[6px]"
    >
      <div className="focus-in w-full max-w-md rounded-[1.75rem] border border-white/60 bg-panel p-6 text-center shadow-2xl sm:p-8">
        <div aria-hidden className="mx-auto flex items-center justify-center gap-3 text-accent">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent/10">
            <AppWindow className="size-7" />
          </span>
          <ArrowRight className="size-5 animate-pulse text-soft" />
          <span className="grid size-14 place-items-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30">
            <Monitor className="size-7" />
          </span>
        </div>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold tracking-wide text-live uppercase">
          <span className="size-2 animate-pulse rounded-full bg-live" /> Recording
        </p>
        <h2 id="go-record-title" className="display mt-2 text-3xl sm:text-4xl">
          Off you go
        </h2>
        <ol className="mx-auto mt-5 grid max-w-xs gap-3 text-left text-sm leading-snug">
          <li className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/12 text-xs font-bold text-accent-strong">
              1
            </span>
            <span>
              <strong className="font-semibold">Go to the screen you want to record:</strong> the
              window, tab or app you&apos;re showing.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/12 text-xs font-bold text-accent-strong">
              2
            </span>
            <span>
              <strong className="font-semibold">Come back to this tab when you&apos;re done</strong>{" "}
              and press <Square className="inline size-3.5 fill-live text-live" /> to stop. Your
              browser&apos;s &ldquo;Stop sharing&rdquo; button works too.
            </span>
          </li>
        </ol>
        <button
          type="button"
          autoFocus
          onClick={() => setIsOpen(false)}
          className="mt-7 w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function LiveScreen({
  state,
  stream,
  mode,
}: {
  state: Exclude<RecorderState, { phase: "idle" }>;
  stream: MediaStream | undefined;
  mode: Mode;
}) {
  const panel =
    "mat relative flex aspect-[4/5] w-full flex-col justify-center overflow-hidden sm:aspect-[7/4]";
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
      body:
        mode === "studio"
          ? "Most of it is already uploaded. Studio opens next."
          : "Most of it is already uploaded. Your link is next.",
    },
    failed: {
      title: "Still safe",
      body: "The upload stopped, but your whole recording is saved on this computer. Check your connection and try again.",
    },
  }[state.phase];
  return (
    <div className={`${panel} px-[7%] pb-[14%] sm:pb-[4%]`}>
      <h2 className="display max-w-[9ch] text-[clamp(2.4rem,7.2vw,6.25rem)]">{copy.title}</h2>
      <p className="mt-[4%] max-w-[34ch] text-[clamp(1rem,1.5vw,1.25rem)] leading-snug text-soft">
        {copy.body}
      </p>
    </div>
  );
}

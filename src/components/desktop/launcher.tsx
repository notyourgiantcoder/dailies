"use client";

import {
  Aperture,
  AppWindow,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Crop,
  HardDrive,
  Library,
  Mic,
  Monitor,
  RefreshCw,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import { TRIAL } from "@/lib/trial";
import { packImage } from "@/render/export-image";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { DeviceRow } from "@/components/recorder/setup-parts";
import { AccountLine } from "./account-gate";
import { HeaderButton } from "./header-button";
import { LauncherBar } from "./launcher-bar";
import { type LauncherPanel, LauncherPanels } from "./launcher-panels";
import { useTakeAccess, useTakeEffects } from "./take-choices";
import { useNotices } from "./use-notices";
import { useDevices } from "@/components/recorder/use-camera-preview";
import { useControlStyle } from "@/components/recorder/use-control-style";
import { type RecordingMode, useRecordingMode } from "@/components/recorder/use-recording-mode";
import { Mark } from "@/components/ui/mark";
import { api, sharePath } from "@/lib/api";
import { withAutoZooms } from "@/lib/auto-zoom";
import type { CursorTrack } from "@/lib/recording";
import { SITE_URL } from "@/lib/project";
import { DEFAULT_BACKDROP } from "@/lib/backdrops";
import type {
  AreaCrop,
  DesktopBridge,
  DesktopCommand,
  DesktopSource,
  DesktopState,
} from "@/lib/desktop";
import { useRecorder } from "@/recorder/use-recorder";

type Mode = "display" | "window" | "area" | "camera";

const CURSOR_EVERY_MS = 80;
/** Matches what the server keeps. Ten minutes of busy pointing fits. */
const CURSOR_LIMIT = 12_000;

const MODES: { value: Mode; label: string; icon: ReactNode }[] = [
  { value: "display", label: "Display", icon: <Monitor /> },
  { value: "window", label: "Window", icon: <AppWindow /> },
  { value: "area", label: "Area", icon: <Crop /> },
  { value: "camera", label: "Camera", icon: <Camera /> },
];

const RECORDING_MODES: { value: RecordingMode; label: string; icon: ReactNode; note: string }[] = [
  {
    value: "instant",
    label: "Instant",
    icon: <Zap />,
    note: "Stop, and the link is on your clipboard.",
  },
  {
    value: "studio",
    label: "Studio",
    icon: <Clapperboard />,
    note: "Recorded sharper. The editor opens when you stop.",
  },
  {
    value: "screenshot",
    label: "Screenshot",
    icon: <Aperture />,
    note: "Snap it, then draw, blur and highlight before you share.",
  },
];

/** What the screenshot editor can do, listed while Screenshot is picked. */
const SCREENSHOT_TOOLS = [
  "Arrows",
  "Boxes",
  "Pen",
  "Highlight",
  "Text",
  "Steps",
  "Blur",
  "Spotlight",
  "Crop",
  "Backgrounds",
];

/** Everything chosen in the launcher, kept for "start this take again". */
type Choice = {
  mode: Mode;
  sourceId: string | null;
  crop: AreaCrop | null;
  camera: boolean;
  cameraId?: string;
  microphone: boolean;
  microphoneId?: string;
  systemAudio: boolean;
};

/**
 * The desktop app's main window: what to record, which camera and microphone, and the start
 * button. It also runs the recording itself while hidden, and tells the floating controls how
 * it's going.
 */
export function Launcher({
  desktop,
  hasAi,
  email,
  hasStorage,
}: {
  desktop: DesktopBridge;
  hasAi: boolean;
  email: string;
  /** Without it, videos and screenshots are free ones, kept for a while. */
  hasStorage: boolean;
}) {
  const [pickedMode, setMode] = useState<Mode>("display");
  const [sources, setSources] = useState<DesktopSource[]>([]);
  const [chosen, setChosen] = useState<Record<"display" | "window", string | null>>({
    display: null,
    window: null,
  });
  const [area, setArea] = useState<{ sourceId: string; crop: AreaCrop } | null>(null);
  const [camera, setCamera] = useState(true);
  const [cameraId, setCameraId] = useState<string>();
  const [microphone, setMicrophone] = useState(true);
  const [microphoneId, setMicrophoneId] = useState<string>();
  const [systemAudio, setSystemAudio] = useState(desktop.platform === "win32");
  // Chosen in Settings, under Preferences.
  const [style] = useControlStyle();
  const { cameras, microphones } = useDevices(sources.length);
  const [effects, setEffects] = useTakeEffects();
  const [access, setAccess] = useTakeAccess();
  const isPrivate = access === "private";
  const notices = useNotices();
  const [panel, setPanel] = useState<LauncherPanel | null>(null);
  const [areNotesOpen, setAreNotesOpen] = useState(false);
  useEffect(() => desktop.onNotes?.(setAreNotesOpen), [desktop]);

  const [recordingMode, setRecordingMode] = useRecordingMode();
  const isScreenshot = recordingMode === "screenshot";
  // A screenshot of just the camera isn't a thing, so it falls back to the display.
  const mode: Mode = isScreenshot && pickedMode === "camera" ? "display" : pickedMode;
  // Where the pointer went during the take, for Studio's auto zoom.
  const cursorTrack = useRef<CursorTrack>([]);
  /**
   * Keeps the pointer's track with the video, for zooms that follow it. A Studio take starts with
   * them on, and one switch in the editor takes them off. An Instant link is sent as it was filmed.
   */
  const saveCursor = useCallback(async (id: string, cursor: CursorTrack, isStudio: boolean) => {
    if (cursor.length < 2) return;
    const { tracks, edit, durationMs } = await api.getRecording(id);
    if (!tracks.screen) return;
    await api.updateRecording(
      id,
      isStudio ? { cursor, edit: withAutoZooms(edit, cursor, durationMs) } : { cursor },
    );
  }, []);
  /** Studio opens the editor. Instant copies the link and says so, and opens nothing. */
  const finish = useCallback(
    (id: string) => {
      const cursor = cursorTrack.current;
      cursorTrack.current = [];
      const isStudio = recordingMode === "studio";
      // Saved before Studio opens, so it's there from the start. It's a bonus, so it never blocks.
      const saved = saveCursor(id, cursor, isStudio).catch(() => undefined);
      if (isStudio) return void saved.then(() => desktop.open(`/v/${id}?studio`));
      desktop.copyText(new URL(sharePath(id), location.origin).href);
      desktop.showShared(id);
    },
    [desktop, recordingMode, saveCursor],
  );
  const recorder = useRecorder(finish, { staysAfterSave: true, writesNotes: hasAi });
  const { state, capture, elapsedMs, recordingId, readElapsedMs } = recorder;

  const isRecording = state.phase === "recording";
  useEffect(() => {
    if (state.phase === "countdown") cursorTrack.current = [];
  }, [state.phase]);
  useEffect(() => {
    const read = desktop.cursor;
    if (!isRecording || !read) return;
    let isWaiting = false;
    const timer = setInterval(() => {
      if (isWaiting || cursorTrack.current.length >= CURSOR_LIMIT) return;
      isWaiting = true;
      const atMs = Math.round(readElapsedMs());
      void read()
        .then((point) => {
          if (!point) return;
          const last = cursorTrack.current.at(-1);
          const x = Math.round(point.x * 1000) / 1000;
          const y = Math.round(point.y * 1000) / 1000;
          // Only changes, plus one a second, keep a long take small.
          if (last && last[1] === x && last[2] === y && atMs - last[0] < 1000) return;
          cursorTrack.current.push([atMs, x, y]);
        })
        .catch(() => undefined)
        .finally(() => (isWaiting = false));
    }, CURSOR_EVERY_MS);
    return () => clearInterval(timer);
  }, [desktop, isRecording, readElapsedMs]);

  const refresh = useCallback(() => {
    desktop
      .listSources()
      .then(setSources)
      .catch(() => setSources([]));
  }, [desktop]);
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const screens = sources.filter((source) => source.kind === "screen");
  const appWindows = sources.filter((source) => source.kind === "window");
  const displayId = chosen.display ?? screens[0]?.id ?? null;
  const windowId =
    chosen.window && appWindows.some((source) => source.id === chosen.window)
      ? chosen.window
      : null;

  // The bubble shows whenever the camera is on, so you can frame yourself before starting.
  useEffect(() => {
    desktop.setCamera(camera && !isScreenshot ? (cameraId ?? "default") : null);
  }, [desktop, camera, cameraId, isScreenshot]);

  const choice: Choice = {
    mode,
    sourceId:
      mode === "display" ? displayId : mode === "window" ? windowId : (area?.sourceId ?? null),
    crop: mode === "area" ? (area?.crop ?? null) : null,
    camera,
    cameraId,
    microphone,
    microphoneId,
    systemAudio,
  };
  const canStart =
    (mode === "camera" ? camera : Boolean(choice.sourceId)) && state.phase === "idle";

  // Screenshots: Blimp steps aside, takes the picture, saves it, and opens the editor on it.
  const [shot, setShot] = useState<{ isBusy: boolean; error?: string }>({ isBusy: false });
  const canSnap =
    Boolean(desktop.capture) && !shot.isBusy && (mode === "area" || Boolean(choice.sourceId));
  const snap = async () => {
    if (!desktop.capture) return;
    setShot({ isBusy: true });
    try {
      let target = { sourceId: choice.sourceId, crop: choice.crop };
      if (mode === "area") {
        // Drawn fresh each time, like any screenshot tool.
        const picked = await desktop.pickArea();
        if (!picked) return setShot({ isBusy: false });
        setArea(picked);
        target = picked;
      }
      const png = await desktop.capture(target);
      if (!png) throw new Error("Blimp couldn't see that. If it was a window, it may have closed.");
      const image = await createImageBitmap(new Blob([png as BlobPart], { type: "image/png" }));
      const packed = await packImage({ image, width: image.width, height: image.height });
      const saved = await api.createScreenshot(packed, isPrivate);
      desktop.open(`/v/${saved.id}`);
      desktop.hide();
      setShot({ isBusy: false });
    } catch (error) {
      setShot({
        isBusy: false,
        error: error instanceof Error ? error.message : "That didn't work. Try again.",
      });
    }
  };

  const pendingCrop = useRef<AreaCrop | null>(null);
  const start = useCallback(
    async (next: Choice) => {
      const recordsScreen = next.mode !== "camera";
      pendingCrop.current = next.crop;
      await desktop.prepare({
        sourceId: recordsScreen ? next.sourceId : null,
        systemAudio: recordsScreen && next.systemAudio,
        controlStyle: style,
      });
      await recorder.start(
        {
          screen: recordsScreen,
          camera: next.camera,
          cameraId: next.cameraId,
          microphone: next.microphone,
          microphoneId: next.microphoneId,
        },
        DEFAULT_BACKDROP,
        {
          quality: recordingMode === "studio" ? "high" : "standard",
          isPrivate,
          effects: next.camera ? effects : undefined,
        },
      );
    },
    [desktop, recorder, style, recordingMode, isPrivate, effects],
  );

  // An area is the whole display, cropped. Studio can change the crop later.
  useEffect(() => {
    const crop = pendingCrop.current;
    if (!recordingId || !crop) return;
    pendingCrop.current = null;
    void (async () => {
      const saved = await api.getRecording(recordingId);
      await api.updateRecording(recordingId, { edit: { ...saved.edit, aspect: "auto", crop } });
    })().catch(() => undefined);
  }, [recordingId]);

  // The floating controls are drawn by another window, so this one reports to it.
  const latest = useRef({ state, elapsedMs, recordingId, capture });
  useEffect(() => {
    latest.current = { state, elapsedMs, recordingId, capture };
  });
  useEffect(() => {
    const send = () => {
      const now = latest.current;
      const report: DesktopState = {
        phase: now.state.phase,
        secondsLeft: now.state.phase === "countdown" ? now.state.secondsLeft : 0,
        elapsedMs: now.elapsedMs,
        recordingId: now.recordingId,
        hasSound: Boolean(now.capture?.readLevel),
        level: now.capture?.readLevel?.() ?? 0,
      };
      desktop.sendState(report);
    };
    send();
    if (state.phase === "idle") return;
    const timer = setInterval(send, 100);
    return () => clearInterval(timer);
  }, [desktop, state, elapsedMs, recordingId]);

  const lastChoice = useRef(choice);
  useEffect(() => {
    if (state.phase === "idle") lastChoice.current = choice;
  });
  // Subscribed once, so a press is never handled twice. The handler always sees the latest state.
  const handleCommand = useRef<(command: DesktopCommand) => void>(() => {});
  const isRestarting = useRef(false);
  useEffect(() => {
    handleCommand.current = (command) => {
      if (command === "pause") recorder.pause();
      else if (command === "resume") recorder.resume();
      else if (command === "stop") void recorder.stop();
      else if (command === "discard") void recorder.discard();
      else if (command === "retry") void recorder.retrySave();
      else if (command === "restart" && !isRestarting.current) {
        isRestarting.current = true;
        void (async () => {
          try {
            await recorder.discard();
            await start(lastChoice.current);
          } finally {
            isRestarting.current = false;
          }
        })();
      }
    };
  });
  useEffect(() => desktop.onCommand((command) => handleCommand.current(command)), [desktop]);

  const chooseArea = async () => {
    const picked = await desktop.pickArea();
    if (picked) setArea(picked);
  };

  // Picking a window, or one of several screens, takes over the panel for a moment.
  const [picking, setPicking] = useState<"display" | "window" | null>(null);
  const chooseMode = (next: Mode) => {
    setMode(next);
    // A screenshot's area is drawn when you take it.
    if (next === "area" && !area && !isScreenshot) void chooseArea();
    if (next === "window" && !windowId) setPicking("window");
  };
  const target = describeTarget(mode, {
    screens,
    display: screens.find((source) => source.id === displayId),
    window: appWindows.find((source) => source.id === windowId),
    hasArea: Boolean(area),
    isScreenshot,
  });
  const openTarget = () => {
    if (mode === "area") {
      if (!isScreenshot) void chooseArea();
    } else if (mode === "window" || (mode === "display" && screens.length > 1)) setPicking(mode);
  };

  return (
    <div className="h-dvh p-2.5 select-none">
      <div className="launcher kit flex h-full flex-col overflow-hidden rounded-[1.35rem]">
        <header className="flex h-13 shrink-0 items-center gap-2 pr-2 pl-4 [-webkit-app-region:drag]">
          <Mark className="size-8" />
          <span className="display text-[1.0625rem]">Blimp</span>
          <span className="flex-1" />
          <div className="flex gap-0.5 [-webkit-app-region:no-drag]">
            <HeaderButton label="Library" onClick={() => desktop.open("/library")}>
              <Library />
            </HeaderButton>
            <HeaderButton label="Storage" onClick={() => desktop.open("/settings/storage")}>
              <HardDrive />
            </HeaderButton>
            <HeaderButton label="Hide" onClick={() => desktop.hide()}>
              <X />
            </HeaderButton>
          </div>
        </header>

        {picking ? (
          <SourceList
            kind={picking}
            sources={picking === "display" ? screens : appWindows}
            selected={picking === "display" ? displayId : windowId}
            onPick={(id) => {
              setChosen((current) => ({ ...current, [picking]: id }));
              setPicking(null);
            }}
            onBack={() => setPicking(null)}
            onRefresh={refresh}
          />
        ) : panel ? (
          <LauncherPanels
            panel={panel}
            desktop={desktop}
            cameraId={cameraId}
            effects={effects}
            onEffects={setEffects}
            notices={notices}
            onBack={() => setPanel(null)}
          />
        ) : (
          <main className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-x-hidden overflow-y-auto px-3 pb-3">
            <div role="radiogroup" aria-label="Mode" className="segmented grid grid-cols-3">
              {RECORDING_MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={recordingMode === option.value}
                  title={option.note}
                  onClick={() => setRecordingMode(option.value)}
                >
                  {option.icon}
                  {option.label}
                </button>
              ))}
            </div>

            <div
              role="radiogroup"
              aria-label={isScreenshot ? "What to capture" : "What to record"}
              className={`grid gap-1.5 ${isScreenshot ? "grid-cols-3" : "grid-cols-4"}`}
            >
              {MODES.filter((option) => !isScreenshot || option.value !== "camera").map(
                (option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === option.value}
                    onClick={() => chooseMode(option.value)}
                    className="source-tile"
                  >
                    {option.icon}
                    {option.label}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              onClick={openTarget}
              disabled={!target.canChange}
              className="row-button group/target"
            >
              <span className="row-icon">{target.icon}</span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[0.6875rem] font-semibold tracking-wide text-soft uppercase">
                  {isScreenshot ? "Capturing" : "Recording"}
                </span>
                <span className="block truncate text-sm font-medium">{target.label}</span>
              </span>
              {target.canChange && (
                <span className="flex items-center text-xs font-semibold text-soft group-hover/target:text-ink">
                  {target.action}
                  <ChevronRight className="size-4" />
                </span>
              )}
            </button>

            {isScreenshot ? (
              <div className="card">
                <div className="p-3.5">
                  <p className="text-[0.8125rem] font-medium">Then mark it up in the editor</p>
                  <ul aria-label="Editing tools" className="mt-2.5 flex flex-wrap gap-1.5">
                    {SCREENSHOT_TOOLS.map((tool) => (
                      <li
                        key={tool}
                        className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent"
                      >
                        {tool}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <>
                <div className="card grid">
                  <DeviceRow
                    label="Camera"
                    icon={<Camera />}
                    isOn={camera}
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
                  />
                  {desktop.platform === "win32" && (
                    <DeviceRow
                      label="Computer sound"
                      icon={<Volume2 />}
                      isOn={systemAudio && mode !== "camera"}
                      disabled={mode === "camera"}
                      onToggle={() => setSystemAudio(!systemAudio)}
                    />
                  )}
                </div>
              </>
            )}

            <LauncherBar
              canUseEffects={camera && !isScreenshot}
              effects={effects}
              areNotesOpen={areNotesOpen}
              onNotes={() => (desktop.toggleNotes ? desktop.toggleNotes() : setPanel("updates"))}
              access={access}
              onAccess={setAccess}
              hasNews={notices.hasNew}
              onPanel={setPanel}
              onSettings={() => desktop.open("/settings/preferences")}
              onHelp={() => desktop.openInBrowser(`${location.origin}/#questions`)}
              onQuit={() => desktop.quit()}
            />
            {(isScreenshot ? shot.error : state.phase === "idle" && state.error) && (
              <p
                role="alert"
                className="rounded-xl bg-live/15 px-3 py-2 text-sm font-medium text-[#c4283a]"
              >
                {isScreenshot ? shot.error : state.phase === "idle" && state.error}
              </p>
            )}
            {isScreenshot && !desktop.capture && (
              <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm font-medium">
                This copy of Blimp is too old to take screenshots.{" "}
                <button
                  type="button"
                  onClick={() => desktop.openInBrowser(`${SITE_URL}/#desktop`)}
                  className="font-semibold text-accent underline underline-offset-2"
                >
                  Get the new one
                </button>
              </p>
            )}
            {isScreenshot ? (
              <button
                type="button"
                disabled={!canSnap}
                onClick={() => void snap()}
                className="start-button"
              >
                <Aperture className="size-[1.125rem]" />
                {shot.isBusy
                  ? "Saving your screenshot…"
                  : mode === "area"
                    ? "Draw an area and snap"
                    : "Take screenshot"}
              </button>
            ) : (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => void start(choice)}
                className="start-button"
              >
                <span className="size-3 rounded-full bg-live shadow-[0_0_0_3px_rgb(255_255_255/0.9)]" />
                Start recording
              </button>
            )}
            {hasStorage ? (
              <p className="-mt-1 text-center text-xs text-soft">
                {RECORDING_MODES.find((option) => option.value === recordingMode)?.note}
              </p>
            ) : (
              <p className="-mt-1 text-center text-xs text-soft">
                {isScreenshot
                  ? `Free for now: kept ${TRIAL.days} days.`
                  : `Free for now: up to ${TRIAL.maxMs / 60_000} minutes, kept ${TRIAL.days} days.`}{" "}
                <button
                  type="button"
                  onClick={() => desktop.open("/settings/storage")}
                  className="font-semibold text-accent-strong underline underline-offset-2"
                >
                  Connect storage to keep it
                </button>
              </p>
            )}
            <AccountLine email={email} />
          </main>
        )}
      </div>
    </div>
  );
}

function describeTarget(
  mode: Mode,
  {
    screens,
    display,
    window,
    hasArea,
    isScreenshot,
  }: {
    screens: DesktopSource[];
    display: DesktopSource | undefined;
    window: DesktopSource | undefined;
    hasArea: boolean;
    isScreenshot: boolean;
  },
): { icon: ReactNode; label: string; action: string; canChange: boolean } {
  if (mode === "camera") {
    return { icon: <Camera />, label: "Just your camera, no screen", action: "", canChange: false };
  }
  if (mode === "area" && isScreenshot) {
    return {
      icon: <Crop />,
      label: "You'll drag a box when you snap",
      action: "",
      canChange: false,
    };
  }
  if (mode === "area") {
    return {
      icon: <Crop />,
      label: hasArea ? "The area you drew" : "Drag a box over your screen",
      action: hasArea ? "Redraw" : "Draw",
      canChange: true,
    };
  }
  if (mode === "window") {
    return {
      icon: window?.icon ? (
        // A data URL from the desktop app, so next/image has nothing to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={window.icon} alt="" className="size-5" />
      ) : (
        <AppWindow />
      ),
      label: window?.name ?? "Pick a window",
      action: window ? "Change" : "Pick",
      canChange: true,
    };
  }
  return {
    icon: <Monitor />,
    label: screens.length > 1 ? (display?.name ?? "Pick a screen") : "Your entire screen",
    action: "Change",
    canChange: screens.length > 1,
  };
}

/** Every screen or open window, as pictures, filling the panel until one is picked. */
function SourceList({
  kind,
  sources,
  selected,
  onPick,
  onBack,
  onRefresh,
}: {
  kind: "display" | "window";
  sources: DesktopSource[];
  selected: string | null;
  onPick: (id: string) => void;
  onBack: () => void;
  onRefresh: () => void;
}) {
  return (
    <main className="flex min-h-0 flex-1 flex-col px-3 pb-3">
      <div className="flex items-center gap-1 pb-2">
        <HeaderButton label="Back" onClick={onBack}>
          <ChevronLeft />
        </HeaderButton>
        <span className="flex-1 text-sm font-semibold">
          {kind === "display" ? "Choose a screen" : "Choose a window"}
        </span>
        <HeaderButton label="Refresh the list" onClick={onRefresh}>
          <RefreshCw />
        </HeaderButton>
      </div>
      {sources.length === 0 ? (
        <p className="card p-4 text-center text-sm text-soft">No open windows found.</p>
      ) : (
        <div
          role="radiogroup"
          aria-label={kind === "display" ? "Screens" : "Windows"}
          className="scroll-slim -mx-1 grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto px-1 pb-1"
        >
          {sources.map((source) => (
            <button
              key={source.id}
              type="button"
              role="radio"
              aria-checked={source.id === selected}
              onClick={() => onPick(source.id)}
              className="source-card"
            >
              {source.thumbnail ? (
                // Data URLs from the desktop app, so next/image has nothing to optimise.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={source.thumbnail}
                  alt=""
                  className="aspect-video w-full rounded-lg object-cover"
                />
              ) : (
                <span className="aspect-video w-full rounded-lg bg-hover" />
              )}
              <span className="flex min-w-0 items-center gap-1.5 px-0.5">
                {source.icon && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={source.icon} alt="" className="size-3.5 shrink-0" />
                )}
                <span className="truncate text-xs font-medium">{source.name}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}

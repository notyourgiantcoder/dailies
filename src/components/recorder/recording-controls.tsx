"use client";

import {
  Focus,
  LoaderCircle,
  PanelBottom,
  PanelTop,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { formatTime } from "@/lib/format";
import type { RecorderState } from "@/recorder/use-recorder";
import { LevelMeter } from "./level-meter";
import { LiveVideo } from "./live-video";
import type { ControlStyle } from "./use-control-style";

export type ControlsProps = {
  state: Exclude<RecorderState, { phase: "idle" }>;
  elapsedMs: number;
  recordingId: string | null;
  camera: MediaStream | undefined;
  readLevel: (() => number) | null | undefined;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onRetry: () => void;
  /** Missing when the browser can't float a window, or one is already open. */
  onFloat?: () => void;
  /**
   * The button that switches styles. The desktop app leaves it out, because the style is chosen
   * in Settings there; on the web it explains that the notch is the desktop app's.
   */
  onChangeStyle?: (style: ControlStyle) => void;
  /** Focus, offered by the desktop app's edge tab when there's more than one window to blur. */
  focus?: { isOn: boolean; onToggle: () => void };
  /** Throws this take away and starts a new one. Only the desktop app offers it. */
  onRestart?: () => void;
};

const isLive = ({ phase }: ControlsProps["state"]) => phase === "recording" || phase === "paused";

/** Round buttons on black. */
const ROUND =
  "grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-[background-color,scale] duration-200 hover:bg-white/20 active:scale-90 [&_svg]:size-[1.125rem]";
/** How long the sphere takes to glide to the side after a drag, matching the app's own glide. */
const LAND_MS = 420;

const SMALL =
  "grid size-8 shrink-0 place-items-center rounded-full text-white/70 transition-colors duration-200 hover:bg-white/12 hover:text-white [&_svg]:size-4";

/**
 * A laptop notch: black, flush with the top edge, with the time and the microphone on either
 * side of where the camera would be. Hover, or tab into it, and it grows into the controls.
 */
export function NotchControls(props: ControlsProps) {
  const { state } = props;
  // Some moments need a button straight away, so the notch stays open for them.
  const isPinned = state.phase === "countdown" || state.phase === "failed";
  return (
    <div
      data-pinned={isPinned || undefined}
      className="mac-notch group/notch fixed top-0 left-1/2 z-40 -translate-x-1/2"
    >
      <NotchEars {...props} />
      <div className="mac-notch-body grid">
        <div className="min-h-0 overflow-hidden">
          <div className="mac-notch-content flex items-center justify-center gap-2 px-4 pt-1 pb-3.5">
            <NotchBody {...props} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The always-there top line: status on the left, sound on the right. */
function NotchEars({ state, elapsedMs, camera, readLevel }: ControlsProps) {
  const live = isLive(state);
  return (
    <div className="flex h-(--notch-height) items-center gap-2 px-3.5 text-[0.8125rem] font-semibold">
      {live ? (
        <span className="flex items-center gap-1.5 tabular-nums">
          <span
            className={`size-2 rounded-full ${state.phase === "paused" ? "bg-amber-400" : "animate-pulse bg-live shadow-[0_0_8px_var(--live)]"}`}
          />
          <span role="timer" className={state.phase === "paused" ? "text-white/60" : ""}>
            {formatTime(elapsedMs)}
          </span>
        </span>
      ) : (
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {(state.phase === "preparing" || state.phase === "saving") && (
            <LoaderCircle className="size-3.5 shrink-0 animate-spin text-white/70" />
          )}
          {state.phase === "failed" && <span className="size-2 shrink-0 rounded-full bg-live" />}
          {STATUS[state.phase]?.(state)}
        </span>
      )}
      <span className="flex-1" />
      {live && state.phase === "paused" && <span className="text-white/60">Paused</span>}
      {live && state.phase === "recording" && readLevel && (
        <LevelMeter readLevel={readLevel} className="h-3.5 text-[#30d158]" />
      )}
      {live && camera && (
        <LiveVideo
          stream={camera}
          className="size-5.5 -scale-x-100 rounded-full object-cover ring-1 ring-white/20"
        />
      )}
    </div>
  );
}

const STATUS: Partial<
  Record<ControlsProps["state"]["phase"], (state: ControlsProps["state"]) => ReactNode>
> = {
  preparing: () => "Getting ready",
  countdown: (state) => state.phase === "countdown" && `Recording in ${state.secondsLeft}`,
  saving: () => "Saving your video",
  failed: () => "Upload stopped",
};

/** What the notch grows into. */
function NotchBody(props: ControlsProps) {
  const { state, onDiscard, onRetry } = props;
  if (state.phase === "countdown") {
    return (
      <button
        type="button"
        onClick={onDiscard}
        className={`${ROUND} h-9 w-auto px-4 text-sm font-semibold`}
      >
        Cancel
      </button>
    );
  }
  if (state.phase === "failed") {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="h-9 rounded-full bg-white px-4 text-sm font-semibold text-black transition-transform active:scale-95"
      >
        Try again
      </button>
    );
  }
  if (!isLive(state)) return null;
  return (
    <>
      <div className="flex flex-1 justify-start gap-0.5">
        <SideControls {...props} style="notch" />
      </div>
      <TakeControls {...props} />
      <div className="flex flex-1 justify-end gap-0.5">
        <SwitchControls {...props} style="notch" />
      </div>
    </>
  );
}

/** Restart, pause or resume, stop, delete: the four that matter while recording. */
function TakeControls({ state, onPause, onResume, onStop, onDiscard, onRestart }: ControlsProps) {
  return (
    <div className="flex items-center gap-2">
      {onRestart && (
        <button
          type="button"
          aria-label="Start this take again"
          title="Start this take again"
          onClick={onRestart}
          className={ROUND}
        >
          <RotateCcw />
        </button>
      )}
      {state.phase === "paused" ? (
        <button
          type="button"
          aria-label="Resume"
          title="Resume"
          onClick={onResume}
          className={ROUND}
        >
          <Play fill="currentColor" />
        </button>
      ) : (
        <button type="button" aria-label="Pause" title="Pause" onClick={onPause} className={ROUND}>
          <Pause fill="currentColor" />
        </button>
      )}
      <StopButton onStop={onStop} />
      <button
        type="button"
        aria-label={onRestart ? "Delete" : "Delete and start over"}
        title={onRestart ? "Delete" : "Delete and start over"}
        onClick={onDiscard}
        className={ROUND}
      >
        <Trash2 />
      </button>
    </div>
  );
}

function StopButton({ onStop }: { onStop: () => void }) {
  return (
    <button
      type="button"
      aria-label="Stop"
      title="Stop and save"
      onClick={onStop}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-live shadow-[0_0_0_3px_rgb(255_77_94/0.25)] transition-[scale,box-shadow] duration-200 hover:shadow-[0_0_0_5px_rgb(255_77_94/0.3)] active:scale-90"
    >
      <span className="size-3.5 rounded-[0.2rem] bg-white" />
    </button>
  );
}

function SideControls({ recordingId }: ControlsProps & { style: ControlStyle }) {
  return recordingId ? <CopyLinkButton recordingId={recordingId} iconClassName={SMALL} /> : null;
}

function SwitchControls({
  onFloat,
  onChangeStyle,
  style,
}: ControlsProps & { style: ControlStyle }) {
  const other = style === "notch" ? "bar" : "notch";
  return (
    <>
      {onFloat && (
        <button
          type="button"
          aria-label="Float over other apps"
          title="Float over other apps"
          onClick={onFloat}
          className={SMALL}
        >
          <PictureInPicture2 />
        </button>
      )}
      {onChangeStyle && (
        <button
          type="button"
          aria-label={`Switch to the ${other}`}
          title={`Switch to the ${other}`}
          onClick={() => onChangeStyle(other)}
          className={SMALL}
        >
          {other === "bar" ? <PanelBottom /> : <PanelTop />}
        </button>
      )}
    </>
  );
}

/** A dark pill floating near the bottom: everything in one row, nothing hidden. */
export function BarControls(props: ControlsProps) {
  return (
    <div className="fixed bottom-7 left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2">
      <BarPill {...props} />
    </div>
  );
}

function BarPill(props: ControlsProps) {
  const { state, elapsedMs, readLevel, onDiscard, onRetry } = props;
  const live = isLive(state);
  return (
    <div
      role="toolbar"
      aria-label="Recording controls"
      className="rec-bar flex items-center gap-1 rounded-full p-1.5 text-white"
    >
      {live ? (
        <>
          <StopButton onStop={props.onStop} />
          <span className="flex items-center gap-2 pr-1 pl-2 text-[0.9375rem] font-semibold tabular-nums">
            <span role="timer" className={state.phase === "paused" ? "text-white/55" : ""}>
              {formatTime(elapsedMs)}
            </span>
            {state.phase === "paused" ? (
              <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">
                Paused
              </span>
            ) : (
              readLevel && <LevelMeter readLevel={readLevel} className="h-4 text-[#30d158]" />
            )}
          </span>
          <Divider />
          <BarTake {...props} />
          <Divider />
          <SideControls {...props} style="bar" />
          <SwitchControls {...props} style="bar" />
        </>
      ) : (
        <span className="flex items-center gap-2 py-1 pr-1 pl-3 text-[0.9375rem] font-medium">
          {(state.phase === "preparing" || state.phase === "saving") && (
            <LoaderCircle className="size-4 animate-spin text-white/70" />
          )}
          {STATUS[state.phase]?.(state)}
          {state.phase === "countdown" && (
            <button
              type="button"
              onClick={onDiscard}
              className="ml-2 h-9 rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/20"
            >
              Cancel
            </button>
          )}
          {state.phase === "failed" && (
            <button
              type="button"
              onClick={onRetry}
              className="ml-2 h-9 rounded-full bg-white px-4 text-sm font-semibold text-black"
            >
              Try again
            </button>
          )}
        </span>
      )}
    </div>
  );
}

function BarTake({ state, onPause, onResume, onDiscard, onRestart }: ControlsProps) {
  const quiet = `${SMALL} size-9 [&_svg]:size-[1.125rem]`;
  return (
    <>
      {state.phase === "paused" ? (
        <button
          type="button"
          aria-label="Resume"
          title="Resume"
          onClick={onResume}
          className={quiet}
        >
          <Play fill="currentColor" />
        </button>
      ) : (
        <button type="button" aria-label="Pause" title="Pause" onClick={onPause} className={quiet}>
          <Pause fill="currentColor" />
        </button>
      )}
      {onRestart && (
        <button
          type="button"
          aria-label="Start this take again"
          title="Start this take again"
          onClick={onRestart}
          className={quiet}
        >
          <RotateCcw />
        </button>
      )}
      <button
        type="button"
        aria-label={onRestart ? "Delete" : "Delete and start over"}
        title={onRestart ? "Delete" : "Delete and start over"}
        onClick={onDiscard}
        className={quiet}
      >
        <Trash2 />
      </button>
    </>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-white/15" />;
}

/** What the small always-on-top browser window shows, in whichever style is chosen. */
export function FloatingControls({ style, ...props }: ControlsProps & { style: ControlStyle }) {
  if (style === "notch") {
    return (
      <div className="flex h-dvh flex-col bg-black text-white [--notch-height:2.75rem]">
        <NotchEars {...props} camera={undefined} />
        <div className="flex flex-1 items-center justify-center gap-2 px-4 pb-2">
          <NotchBody {...props} />
        </div>
      </div>
    );
  }
  return (
    <div
      className={`room flex h-dvh flex-col items-center gap-3 p-4 ${props.camera ? "justify-between" : "justify-center"}`}
    >
      {props.camera && (
        <LiveVideo
          stream={props.camera}
          className="aspect-square min-h-0 flex-1 -scale-x-100 rounded-full object-cover shadow-lg"
        />
      )}
      <BarPill {...props} />
    </div>
  );
}

/**
 * A small black tab on the side of the screen, out of the way of the app being recorded. It
 * shows whether it's recording; hover it and it slides open into the controls. Drag the tab to
 * move it up and down the edge, or across to the other side.
 */
export function EdgeControls({
  side,
  onDrag,
  ...props
}: ControlsProps & {
  side: "left" | "right";
  /** The pointer's place on the screen while the tab is dragged, and `done` once it's let go. */
  onDrag?: (point: { x: number; y: number; done?: boolean }) => void;
}) {
  const { state, elapsedMs, readLevel, focus, onDiscard, onRetry } = props;
  const live = isLive(state);
  // Some moments need a button straight away, so the tab stays open for them.
  const isPinned = state.phase === "countdown" || state.phase === "failed";
  const [isLanding, setIsLanding] = useState(false);
  const landing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(landing.current), []);
  const drag = useDrag(
    onDrag &&
      ((point) => {
        onDrag(point);
        if (!point.done) return;
        // The app glides the sphere to the nearer side; then it opens back into the tab.
        setIsLanding(true);
        clearTimeout(landing.current);
        landing.current = setTimeout(() => setIsLanding(false), LAND_MS);
      }),
  );
  const isSphere = drag.isDragging || isLanding;

  return (
    <div
      role="toolbar"
      aria-label="Recording controls"
      data-side={side}
      data-shape={isSphere ? "sphere" : "tab"}
      data-pinned={(isPinned && !isSphere) || undefined}
      data-focus={focus?.isOn || undefined}
      data-paused={state.phase === "paused" || undefined}
      className="edge-tab"
    >
      <button
        type="button"
        // No tooltip: it would hang below the small window, and the grab cursor says enough.
        aria-label={STATUS_LABEL[state.phase](state, elapsedMs)}
        aria-roledescription={onDrag ? "draggable" : undefined}
        {...drag.handlers}
        className="edge-tab-handle"
      >
        <EdgeSign state={state} isFocused={focus?.isOn ?? false} />
        <span aria-hidden className="edge-tab-time">
          {live
            ? formatTime(elapsedMs)
            : state.phase === "saving"
              ? "Saving"
              : state.phase === "preparing"
                ? "Ready…"
                : state.phase === "failed"
                  ? "Stopped"
                  : null}
        </span>
      </button>
      <div className="edge-tab-body">
        <div className="min-w-0 overflow-hidden">
          <div className="edge-tab-content">
            {live ? (
              <>
                {state.phase === "paused" ? (
                  <span className="px-1.5 text-xs font-semibold text-amber-300">Paused</span>
                ) : (
                  readLevel && (
                    <LevelMeter readLevel={readLevel} className="mx-1.5 h-3.5 text-[#30d158]" />
                  )
                )}
                <Divider />
                <BarTake {...props} />
                <button
                  type="button"
                  aria-label="Stop"
                  title="Stop and save"
                  onClick={props.onStop}
                  className="edge-tab-stop"
                >
                  <span className="size-3 rounded-[0.2rem] bg-white" />
                </button>
                {(props.recordingId || focus) && <Divider />}
                <SideControls {...props} style="edge" />
                {focus && (
                  <button
                    type="button"
                    aria-pressed={focus.isOn}
                    aria-label="Focus"
                    title={
                      focus.isOn
                        ? "Stop blurring the other windows"
                        : "Blur every window but this one"
                    }
                    onClick={focus.onToggle}
                    className={`${SMALL} size-9 aria-pressed:bg-white aria-pressed:text-black [&_svg]:size-[1.125rem]`}
                  >
                    <Focus />
                  </button>
                )}
              </>
            ) : (
              <>
                {state.phase === "countdown" && (
                  <>
                    <span className="px-1.5 text-sm font-medium text-white/80">Get ready</span>
                    <button
                      type="button"
                      onClick={onDiscard}
                      className="h-8 rounded-full bg-white/10 px-3.5 text-sm font-semibold transition-colors hover:bg-white/20"
                    >
                      Cancel
                    </button>
                  </>
                )}
                {state.phase === "failed" && (
                  <>
                    <span className="max-w-56 truncate px-1.5 text-sm text-white/80">
                      {STATUS.failed?.(state)}
                    </span>
                    <button
                      type="button"
                      onClick={onRetry}
                      className="h-8 rounded-full bg-white px-3.5 text-sm font-semibold text-black"
                    >
                      Try again
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<
  ControlsProps["state"]["phase"],
  (state: ControlsProps["state"], elapsedMs: number) => string
> = {
  preparing: () => "Getting ready",
  countdown: (state) =>
    state.phase === "countdown" ? `Recording in ${state.secondsLeft}` : "Recording soon",
  recording: (_state, elapsedMs) => `Recording, ${formatTime(elapsedMs)}`,
  paused: (_state, elapsedMs) => `Paused at ${formatTime(elapsedMs)}`,
  saving: () => "Saving your video",
  failed: () => "Upload stopped",
};

/** The mark on the handle: a recording dot, the countdown, or a spinner while busy. */
function EdgeSign({ state, isFocused }: { state: ControlsProps["state"]; isFocused: boolean }) {
  if (state.phase === "countdown") {
    return <span className="edge-tab-mark text-[0.9375rem] font-bold">{state.secondsLeft}</span>;
  }
  if (state.phase === "preparing" || state.phase === "saving") {
    return (
      <span className="edge-tab-mark">
        <LoaderCircle className="size-3.5 animate-spin text-white/70" />
      </span>
    );
  }
  return (
    <span className="edge-tab-mark">
      {isFocused && (
        <span className="absolute size-[1.125rem] rounded-full ring-[1.5px] ring-white/60" />
      )}
      <span
        className={`edge-tab-dot ${state.phase === "recording" ? "edge-tab-dot-live" : "bg-amber-400"}`}
      />
    </span>
  );
}

/** A press that moves past a few pixels becomes a drag; a still press is an ordinary click. */
function useDrag(onDrag: ((point: { x: number; y: number; done?: boolean }) => void) | undefined) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const moved = useRef(false);
  if (!onDrag) return { isDragging: false, handlers: {} };
  return {
    isDragging,
    handlers: {
      onPointerDown(event: ReactPointerEvent<HTMLElement>) {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.screenX, y: event.screenY };
        moved.current = false;
      },
      onPointerMove(event: ReactPointerEvent<HTMLElement>) {
        const from = start.current;
        if (!from) return;
        if (!moved.current && Math.hypot(event.screenX - from.x, event.screenY - from.y) < 4) {
          return;
        }
        if (!moved.current) {
          moved.current = true;
          setIsDragging(true);
        }
        onDrag({ x: event.screenX, y: event.screenY });
      },
      onPointerUp(event: ReactPointerEvent<HTMLElement>) {
        if (start.current && moved.current) {
          onDrag({ x: event.screenX, y: event.screenY, done: true });
        }
        start.current = null;
        setIsDragging(false);
      },
      onPointerCancel() {
        start.current = null;
        setIsDragging(false);
      },
      onClick(event: ReactMouseEvent<HTMLElement>) {
        // The tab opens on hover; a click that ended a drag shouldn't do anything else.
        if (moved.current) event.preventDefault();
      },
    },
  };
}

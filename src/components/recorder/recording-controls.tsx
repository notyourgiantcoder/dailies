"use client";

import {
  LoaderCircle,
  PanelBottom,
  PanelTop,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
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
  onChangeStyle: (style: ControlStyle) => void;
  /** Throws this take away and starts a new one. Only the desktop app offers it. */
  onRestart?: () => void;
};

const isLive = ({ phase }: ControlsProps["state"]) => phase === "recording" || phase === "paused";

/** Round buttons on black. */
const ROUND =
  "grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-[background-color,scale] duration-200 hover:bg-white/20 active:scale-90 [&_svg]:size-[1.125rem]";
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
      <button
        type="button"
        aria-label={`Switch to the ${other}`}
        title={`Switch to the ${other}`}
        onClick={() => onChangeStyle(other)}
        className={SMALL}
      >
        {other === "bar" ? <PanelBottom /> : <PanelTop />}
      </button>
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

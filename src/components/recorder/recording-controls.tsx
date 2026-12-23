"use client";

import {
  Ellipsis,
  PanelBottom,
  PanelTop,
  Pause,
  PictureInPicture2,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Fold, useFold } from "@/components/ui/fold";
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
};

const isLive = ({ phase }: ControlsProps["state"]) => phase === "recording" || phase === "paused";

/** Shaped like a laptop's notch: time and stop always, everything else on hover. */
export function NotchControls(props: ControlsProps) {
  return (
    <div className="hardware notch group/notch fixed top-0 left-1/2 z-40 w-max -translate-x-1/2 rounded-b-[1.4rem]">
      <NotchStrip {...props} />
      {isLive(props.state) && (
        <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.3,0,0.1,1)] group-focus-within/notch:grid-rows-[1fr] group-hover/notch:grid-rows-[1fr] [@media(hover:none)]:grid-rows-[1fr]">
          <div className="overflow-hidden">
            <div className="flex items-center justify-center border-t border-line p-1.5">
              <ExtraControls {...props} style="notch" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The notch's top line. Also used on its own in the floating window. */
export function NotchStrip(props: ControlsProps) {
  const { state, camera, readLevel } = props;
  return (
    <div className="flex h-13 min-w-68 items-center gap-2 px-2.5">
      {camera && isLive(state) && (
        <LiveVideo stream={camera} className="size-8 -scale-x-100 rounded-full object-cover" />
      )}
      <Status {...props} />
      {readLevel && isLive(state) && <LevelMeter readLevel={readLevel} />}
      <span className="flex-1" />
      <MainControls {...props} />
    </div>
  );
}

/** The classic floating bar. Everything beyond time, pause and stop folds out of it. */
export function BarControls(props: ControlsProps) {
  const { state, readLevel } = props;
  const fold = useFold();
  return (
    <div className="mat fold-bar fixed bottom-7 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 p-1.5 pl-3">
      <Status {...props} />
      {readLevel && isLive(state) && <LevelMeter readLevel={readLevel} />}
      <MainControls {...props} />
      {isLive(state) && (
        <>
          <Fold id="more" label="More" icon={<Ellipsis />} fold={fold}>
            <ExtraControls {...props} style="bar" />
          </Fold>
        </>
      )}
    </div>
  );
}

function Status({ state, elapsedMs }: ControlsProps) {
  if (isLive(state)) {
    return (
      <span className="flex items-center gap-2 px-1 font-semibold tabular-nums">
        <span
          className={`size-2.5 rounded-full ${state.phase === "paused" ? "bg-soft" : "animate-pulse bg-live"}`}
        />
        <span role="timer">{formatTime(elapsedMs)}</span>
        {state.phase === "paused" && <span className="text-sm text-soft">Paused</span>}
      </span>
    );
  }
  const text: Partial<Record<typeof state.phase, ReactNode>> = {
    preparing: "Getting ready…",
    countdown: state.phase === "countdown" && `Starting in ${state.secondsLeft}`,
    saving: "Finishing the upload…",
    failed: "Upload stopped",
  };
  return <span className="px-2 text-[0.9375rem] font-medium">{text[state.phase]}</span>;
}

function MainControls({ state, onPause, onResume, onStop, onDiscard, onRetry }: ControlsProps) {
  if (state.phase === "countdown") return <Button onClick={onDiscard}>Cancel</Button>;
  if (state.phase === "failed") {
    return (
      <Button variant="accent" onClick={onRetry}>
        Try again
      </Button>
    );
  }
  if (!isLive(state)) return null;
  return (
    <>
      {state.phase === "paused" ? (
        <IconButton label="Resume" onClick={onResume}>
          <Play fill="currentColor" />
        </IconButton>
      ) : (
        <IconButton label="Pause" onClick={onPause}>
          <Pause fill="currentColor" />
        </IconButton>
      )}
      <Button variant="accent" onClick={onStop} className="h-9 px-3.5">
        <Square fill="currentColor" className="!size-3" /> Stop
      </Button>
    </>
  );
}

function ExtraControls({
  recordingId,
  onFloat,
  onDiscard,
  onChangeStyle,
  style,
}: ControlsProps & { style: ControlStyle }) {
  const other = style === "notch" ? "bar" : "notch";
  return (
    <>
      {recordingId && <CopyLinkButton recordingId={recordingId} />}
      {onFloat && (
        <Button onClick={onFloat}>
          <PictureInPicture2 /> Float
        </Button>
      )}
      <IconButton label={`Switch to the ${other}`} onClick={() => onChangeStyle(other)}>
        {other === "bar" ? <PanelBottom /> : <PanelTop />}
      </IconButton>
      <IconButton label="Delete and start over" onClick={onDiscard}>
        <Trash2 />
      </IconButton>
    </>
  );
}

/** What the small always-on-top window shows, in whichever style is chosen. */
export function FloatingControls({ style, ...props }: ControlsProps & { style: ControlStyle }) {
  if (style === "notch") {
    return (
      <div className="hardware flex h-dvh items-center justify-center">
        <div className="w-full">
          <NotchStrip {...props} />
        </div>
      </div>
    );
  }
  return (
    <div className="room flex h-dvh flex-col items-center justify-between gap-3 p-4 text-ink">
      {props.camera && (
        <LiveVideo
          stream={props.camera}
          className="aspect-square min-h-0 flex-1 -scale-x-100 rounded-full object-cover"
        />
      )}
      <div className="mat flex items-center gap-1 p-1.5 pl-3">
        <Status {...props} />
        <MainControls {...props} />
      </div>
    </div>
  );
}

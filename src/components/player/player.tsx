"use client";

import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { IconButton } from "@/components/ui/button";
import { backdropProps, type BackdropId } from "@/lib/backdrops";
import { formatTime } from "@/lib/format";
import type { Range } from "@/lib/timeline";
import type { Playback } from "./playback";
import { usePlaybackState } from "./use-playback";

const RATES = [1, 1.25, 1.5, 2, 0.75];
const SKIP_MS = 5000;

/** The stage plus its controls, keyboard shortcuts and full screen. */
export function Player({
  playback,
  range,
  backdrop,
  stage,
  timeline,
}: {
  playback: Playback;
  range: Range;
  backdrop: BackdropId;
  stage: ReactNode;
  timeline: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const { isPlaying, isMuted, rate, timeMs } = usePlaybackState(playback);

  const toggleFullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void container.current?.requestFullscreen?.();
  };

  const shortcuts: Record<string, () => void> = {
    " ": playback.toggle,
    k: playback.toggle,
    ArrowLeft: () => playback.skip(-SKIP_MS),
    ArrowRight: () => playback.skip(SKIP_MS),
    m: playback.toggleMuted,
    f: toggleFullScreen,
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    // Space on a focused button should press that button, not play the video.
    if (event.metaKey || event.ctrlKey || target.closest("input, textarea, [role=slider]")) return;
    if (event.key === " " && target.closest("button")) return;
    const action = shortcuts[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <div
      ref={container}
      {...backdropProps(backdrop)}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Video player"
      role="group"
      className="group/player text-ink focus-visible:outline-none [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:bg-(--wall) [&:fullscreen]:px-[4vw]"
    >
      <div className="relative mx-auto w-full group-[:fullscreen]/player:max-w-[calc((100dvh-7rem)*16/9)]">
        {stage}
      </div>
      <div className="mt-2 px-1">
        {timeline}
        <div className="mt-1 flex items-center gap-1">
          <IconButton label={isPlaying ? "Pause" : "Play"} onClick={playback.toggle}>
            {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </IconButton>
          <IconButton label={isMuted ? "Unmute" : "Mute"} onClick={playback.toggleMuted}>
            {isMuted ? <VolumeX /> : <Volume2 />}
          </IconButton>
          <span className="px-2 text-sm font-medium tabular-nums">
            {formatTime(timeMs - range.startMs)} / {formatTime(range.endMs - range.startMs)}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            title="Playback speed"
            aria-label={`Playback speed ${rate}. Press to change.`}
            onClick={() => playback.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
            className="h-10 min-w-12 rounded-full px-3 text-sm font-semibold tabular-nums hover:bg-hover"
          >
            {rate}×
          </button>
          <IconButton label="Full screen" onClick={toggleFullScreen}>
            <Maximize />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

"use client";

import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import type { Clip, Edit } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { Recording } from "@/lib/recording";
import { totalLength, toWatched } from "@/lib/timeline";
import type { Ratio } from "@/render/scene";
import type { Playback } from "./playback";
import { shapeOf, Stage } from "./stage";
import { usePlaybackState } from "./use-playback";

const RATES = [1, 1.25, 1.5, 2, 0.75];
const SKIP_MS = 5000;

/** The stage plus its controls, keyboard shortcuts and full screen. */
export function Player({
  recording,
  edit,
  playback,
  clips,
  scrubber,
}: {
  recording: Recording;
  edit: Edit;
  playback: Playback;
  clips: Clip[];
  scrubber: ReactNode;
}) {
  const [ratio, setRatio] = useState<Ratio>({});
  const shape = shapeOf(edit, ratio);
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
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Video player"
      role="group"
      style={{ "--shape": shape } as React.CSSProperties}
      className="player mat group/player mx-auto w-full max-w-[max(22rem,calc((100dvh-19rem)*var(--shape)))] overflow-hidden text-ink focus-visible:outline-none [&:fullscreen]:flex [&:fullscreen]:max-w-none [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:rounded-none"
    >
      <div
        style={{ aspectRatio: shape }}
        className="relative mx-auto w-full max-w-[calc((100dvh-7rem)*var(--shape))] overflow-hidden"
      >
        <Stage recording={recording} edit={edit} playback={playback} onRatio={setRatio} />
      </div>
      <div className="mx-auto w-full max-w-[max(22rem,calc((100dvh-7rem)*var(--shape)))] p-3">
        {scrubber}
        <div className="mt-1 flex items-center gap-1">
          <IconButton
            label={isPlaying ? "Pause" : "Play"}
            onClick={playback.toggle}
            className="bg-accent text-on-accent hover:!bg-accent-strong"
          >
            {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </IconButton>
          <IconButton label={isMuted ? "Unmute" : "Mute"} onClick={playback.toggleMuted}>
            {isMuted ? <VolumeX /> : <Volume2 />}
          </IconButton>
          <span className="px-2 text-sm font-medium tabular-nums">
            {formatTime(toWatched(clips, timeMs))} / {formatTime(totalLength(clips))}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            title="Playback speed"
            aria-label={`Playback speed ${rate}. Press to change.`}
            onClick={() => playback.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
            className="h-10 min-w-12 rounded-[0.7rem] px-3 text-sm font-semibold tabular-nums hover:bg-hover"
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

"use client";

import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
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
/** How long the controls stay after the pointer stops, while the video plays. */
const IDLE_MS = 2200;

const CONTROL =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 [&_svg]:size-[1.125rem]";

/**
 * The stage, with its controls floating over the bottom edge. They step aside while the video
 * plays and the pointer rests, and come back on any movement.
 */
export function Player({
  recording,
  edit,
  playback,
  clips,
  scrubber,
  cover,
  className = "",
}: {
  recording: Recording;
  edit: Edit;
  playback: Playback;
  clips: Clip[];
  scrubber: ReactNode;
  /** Shown over the video before it starts, such as its title. */
  cover?: ReactNode;
  className?: string;
}) {
  const [ratio, setRatio] = useState<Ratio>({});
  const shape = shapeOf(edit, ratio);
  const container = useRef<HTMLDivElement>(null);
  const { isPlaying, isMuted, rate, timeMs } = usePlaybackState(playback);
  const [isIdle, setIsIdle] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Not shown while paused halfway, when people want to read what's on screen.
  const isAtStart = timeMs <= clips[0].startMs + 50;
  const isAtEitherEnd = isAtStart || timeMs >= clips.at(-1)!.endMs - 50;
  const areControlsHidden = isPlaying && isIdle;

  const wake = () => {
    setIsIdle(false);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIsIdle(true), IDLE_MS);
  };
  useEffect(() => () => clearTimeout(idleTimer.current), []);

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
    wake();
    action();
  };

  // Nothing focused yet, as when the page has just opened: the keys still work the video.
  const latestKeyDown = useRef(onKeyDown);
  useEffect(() => {
    latestKeyDown.current = onKeyDown;
  });
  useEffect(() => {
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.target !== document.body || event.defaultPrevented) return;
      latestKeyDown.current(event as unknown as KeyboardEvent);
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, []);

  return (
    <div
      ref={container}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerMove={wake}
      onPointerLeave={() => isPlaying && setIsIdle(true)}
      aria-label="Video player"
      role="group"
      style={
        {
          "--shape": shape,
          aspectRatio: shape,
          // Tall videos stay within the window instead of running off the bottom.
          maxWidth: `max(20rem, calc((100dvh - 17rem) * ${shape}))`,
        } as React.CSSProperties
      }
      data-idle={areControlsHidden}
      className={`player group/player relative isolate w-full overflow-hidden rounded-[1.25rem] bg-[#0d0a16] text-white shadow-[0_30px_70px_-34px_rgb(42_24_110/0.55)] mx-auto ring-1 ring-black/5 focus-visible:outline-none data-[idle=true]:cursor-none [&:fullscreen]:rounded-none ${className}`}
    >
      <div className="absolute inset-0 grid place-items-center">
        <div
          style={{ aspectRatio: shape }}
          className="relative max-h-full w-full [.player:fullscreen_&]:w-auto [.player:fullscreen_&]:h-full"
        >
          <Stage recording={recording} edit={edit} playback={playback} onRatio={setRatio} />
        </div>
      </div>

      {/* Clicking the picture plays and pauses, as on every video site. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => {
          wake();
          playback.toggle();
        }}
        className="absolute inset-0 z-10 cursor-[inherit]"
      />

      {cover && (
        <div
          data-shown={!isPlaying && isAtStart}
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 transition-opacity duration-500 data-[shown=true]:opacity-100"
        >
          {cover}
        </div>
      )}

      <span
        aria-hidden
        data-shown={!isPlaying && isAtEitherEnd}
        className="pointer-events-none absolute inset-0 z-10 grid scale-110 place-items-center opacity-0 transition duration-300 data-[shown=true]:scale-100 data-[shown=true]:opacity-100"
      >
        <span className="grid aspect-square w-[clamp(3.5rem,9%,5.5rem)] place-items-center rounded-full bg-white/95 text-accent shadow-[0_12px_40px_rgb(17_13_28/0.35)] backdrop-blur">
          <Play fill="currentColor" className="size-[42%] translate-x-[6%]" />
        </span>
      </span>

      <div
        data-hidden={areControlsHidden}
        className="on-video absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/65 via-black/30 to-transparent px-3 pt-10 pb-2 transition-opacity duration-300 data-[hidden=true]:pointer-events-none data-[hidden=true]:opacity-0 sm:px-4"
      >
        {scrubber}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause (k)" : "Play (k)"}
            onClick={playback.toggle}
            className={CONTROL}
          >
            {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button
            type="button"
            aria-label={isMuted ? "Unmute" : "Mute"}
            title={isMuted ? "Unmute (m)" : "Mute (m)"}
            onClick={playback.toggleMuted}
            className={CONTROL}
          >
            {isMuted ? <VolumeX /> : <Volume2 />}
          </button>
          <span className="px-2 text-[13px] font-medium text-white/90 tabular-nums">
            {formatTime(toWatched(clips, timeMs))} / {formatTime(totalLength(clips))}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            title="Playback speed"
            aria-label={`Playback speed ${rate}. Press to change.`}
            onClick={() => playback.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
            className="h-8 min-w-11 rounded-full px-2.5 text-[13px] font-semibold text-white tabular-nums hover:bg-white/15"
          >
            {rate}×
          </button>
          <button
            type="button"
            aria-label="Full screen"
            title="Full screen (f)"
            onClick={toggleFullScreen}
            className={CONTROL}
          >
            <Maximize />
          </button>
        </div>
      </div>
    </div>
  );
}

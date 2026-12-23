"use client";

import {
  Clapperboard,
  Film,
  Pause,
  PenTool,
  Play,
  Scissors,
  SkipBack,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { nanoid } from "nanoid";
import { type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Playback } from "@/components/player/playback";
import { usePlaybackState } from "@/components/player/use-playback";
import { useSize } from "@/components/player/use-size";
import { Button, IconButton } from "@/components/ui/button";
import { startDrag } from "@/components/ui/start-drag";
import type { Clip, Edit, Mark, Span } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { Loudness } from "@/lib/silence";
import type { Recording } from "@/lib/recording";
import {
  adjustSpan,
  gapAround,
  gapsBetween,
  placeSpan,
  type Range,
  type SpanPart,
  splitClip,
  stackSpans,
  totalLength,
  toWatched,
} from "@/lib/timeline";
import { Filmstrip } from "./filmstrip";
import { layoutName, markName } from "./options";
import { removeItem, type Select, type Selection } from "./selection";
import type { ChangeEdit } from "./use-editor";

const NEW_SPAN_MS = 3000;
const NUDGE_MS = 100;
const TICK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120].map((seconds) => seconds * 1000);
const TICK_PIXELS = 72;
const MAX_SCALE = 12;

type Props = {
  recording: Recording;
  edit: Edit;
  change: ChangeEdit;
  clips: Clip[];
  playback: Playback;
  selection: Selection;
  onSelect: Select;
  hasScenes: boolean;
  /** Drawn behind the clips as a waveform, once the sound has been read. */
  loudness?: Loudness | null;
};

/**
 * One row for each kind of change, all measured in the original video's time.
 * Cut parts stay visible as gaps, so dragging a clip's edge brings them back.
 */
export function Timeline(props: Props) {
  const { recording, edit, change, clips, playback, selection, onSelect, hasScenes, loudness } =
    props;
  const { durationMs } = recording;
  const { isPlaying, timeMs } = usePlaybackState(playback);
  const [scale, setScale] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const width = useSize(rail)?.width ?? 1;

  useEffect(
    () =>
      playback.onFrame((ms) => {
        if (!playhead.current || !scroller.current) return;
        playhead.current.style.left = `${(ms / durationMs) * 100}%`;
        const x = playhead.current.offsetLeft;
        const { scrollLeft, clientWidth } = scroller.current;
        if (x < scrollLeft || x > scrollLeft + clientWidth) scroller.current.scrollLeft = x - 40;
      }),
    [playback, durationMs],
  );

  const toMs = (pixels: number) =>
    (pixels / (rail.current?.getBoundingClientRect().width || 1)) * durationMs;
  const timeAt = (event: { clientX: number }) =>
    toMs(event.clientX - (rail.current?.getBoundingClientRect().left ?? 0));

  const adjust = (list: "scenes" | "zooms" | "marks" | "clips") => {
    const before: Span[] = list === "clips" ? clips : edit[list];
    return (span: Span, part: SpanPart, deltaMs: number) => {
      const middle = (span.startMs + span.endMs) / 2;
      const isFree = list === "marks";
      const room: Range = isFree
        ? { startMs: 0, endMs: durationMs }
        : gapAround(before, middle, durationMs, span.id);
      const next = adjustSpan(span, part, deltaMs, room);
      change((current) => ({
        ...current,
        [list]: before.map((other) => (other.id === span.id ? next : other)),
      }));
      if (list === "clips") playback.seek(part === "end" ? next.endMs - 1 : next.startMs);
    };
  };

  const add = (list: "zooms" | "scenes", atMs: number) => {
    const place = placeSpan(edit[list], atMs, NEW_SPAN_MS, durationMs);
    if (!place) return;
    const id = nanoid(8);
    change((current) =>
      list === "zooms"
        ? { ...current, zooms: [...current.zooms, { id, ...place, x: 0.5, y: 0.5, scale: 1.8 }] }
        : {
            ...current,
            scenes: [
              ...current.scenes,
              { id, ...place, layout: current.layout === "camera" ? "both" : "camera" },
            ],
          },
    );
    onSelect({ list, id });
    playback.seek((place.startMs + place.endMs) / 2);
  };

  const split = () => {
    const next = splitClip(clips, playback.getState().timeMs, nanoid(8));
    if (next.length > clips.length) change((current) => ({ ...current, clips: next }));
  };
  const canRemove = selection && (selection.list !== "clips" || clips.length > 1);
  const remove = () => {
    if (!selection) return;
    change((current) => removeItem({ ...current, clips }, selection));
    onSelect(null);
  };

  const lane = { durationMs, toMs, selection, onSelect };
  const markRows = stackSpans(edit.marks);
  const step = TICK_STEPS.find((ms) => (ms / durationMs) * width >= TICK_PIXELS) ?? 120_000;

  return (
    <section aria-label="Timeline" className="mat p-3">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
        <IconButton label="Back to the start" onClick={() => playback.seek(0)}>
          <SkipBack />
        </IconButton>
        <IconButton
          label={isPlaying ? "Pause" : "Play"}
          onClick={playback.toggle}
          className="bg-accent text-on-accent hover:!bg-accent-strong"
        >
          {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </IconButton>
        <span className="px-2 text-sm font-medium whitespace-nowrap tabular-nums">
          {formatTime(toWatched(clips, timeMs))} / {formatTime(totalLength(clips))}
        </span>
        <span className="mx-1 h-6 w-px bg-line max-sm:hidden" />
        <Button onClick={split} title="Split the clip here (S)" className="!px-3">
          <Scissors /> Split
        </Button>
        <IconButton label="Delete the selected item" onClick={remove} disabled={!canRemove}>
          <Trash2 />
        </IconButton>
        <label className="ml-auto flex w-36 items-center gap-2 text-sm text-soft max-lg:hidden">
          <span className="sr-only">Timeline zoom</span>
          <ZoomIn className="size-4 shrink-0" />
          <input
            type="range"
            className="range"
            min={1}
            max={MAX_SCALE}
            step={0.1}
            value={scale}
            style={{ "--fill": `${((scale - 1) / (MAX_SCALE - 1)) * 100}%` } as React.CSSProperties}
            onChange={(event) => setScale(event.target.valueAsNumber)}
          />
        </label>
      </div>

      <div className="mt-2 grid max-h-[14.75rem] grid-cols-[auto_minmax(0,1fr)] gap-x-3 overflow-y-auto scroll-slim">
        <div className="space-y-1.5 pt-7 text-sm font-medium text-soft">
          <LaneName icon={<Film />} isTall>
            Clips
          </LaneName>
          <LaneName icon={<ZoomIn />}>Zoom</LaneName>
          {hasScenes && <LaneName icon={<Clapperboard />}>Scene</LaneName>}
          <LaneName icon={<PenTool />}>Marks</LaneName>
        </div>
        <div
          ref={scroller}
          // At full width there is nothing to scroll to, only the playhead's edge.
          className={`scroll-slim overflow-y-hidden pb-1 ${scale > 1 ? "overflow-x-auto" : "overflow-x-hidden"}`}
        >
          <div
            ref={rail}
            style={{ width: `${scale * 100}%` }}
            className="relative space-y-1.5 select-none"
          >
            <div
              className="relative h-[1.375rem] cursor-pointer touch-none text-xs text-soft tabular-nums"
              onPointerDown={(event) => {
                const from = timeAt(event);
                playback.seek(from);
                startDrag(event, { onMove: (dx) => playback.seek(from + toMs(dx)) });
              }}
            >
              {Array.from({ length: Math.ceil(durationMs / step) }, (_, i) => (
                <span
                  key={i}
                  style={{ left: `${((i * step) / durationMs) * 100}%` }}
                  className="absolute top-0 bottom-0 border-l border-line pl-1.5"
                >
                  {formatTime(i * step)}
                </span>
              ))}
            </div>

            <Lane isTall>
              <Filmstrip recording={recording} />
              {gapsBetween(clips, durationMs).map(({ startMs, endMs }) => (
                <span
                  key={startMs}
                  style={{
                    left: `${(startMs / durationMs) * 100}%`,
                    width: `${((endMs - startMs) / durationMs) * 100}%`,
                  }}
                  className="cut-away pointer-events-none absolute inset-y-0"
                />
              ))}
              {loudness && <Waveform loudness={loudness} durationMs={durationMs} />}
              {clips.map((clip) => (
                <SpanBlock
                  key={clip.id}
                  {...lane}
                  span={clip}
                  list="clips"
                  tone="clip"
                  name="Clip"
                  isFixed
                  onAdjust={adjust("clips")}
                >
                  <span className="rounded-md bg-[#110d1c]/75 px-1.5 py-0.5 text-white">
                    {clip.speed === 1 ? formatTime(clip.endMs - clip.startMs) : `${clip.speed}×`}
                  </span>
                </SpanBlock>
              ))}
            </Lane>
            <Lane
              hint={edit.zooms.length === 0 && "Click to zoom in at that moment"}
              onAdd={(event) => add("zooms", timeAt(event))}
            >
              {edit.zooms.map((zoom) => (
                <SpanBlock
                  key={zoom.id}
                  {...lane}
                  span={zoom}
                  list="zooms"
                  name="Zoom"
                  onAdjust={adjust("zooms")}
                >
                  {zoom.scale.toFixed(1)}×
                </SpanBlock>
              ))}
            </Lane>
            {hasScenes && (
              <Lane
                hint={edit.scenes.length === 0 && "Click to change the layout for a moment"}
                onAdd={(event) => add("scenes", timeAt(event))}
              >
                {edit.scenes.map((scene) => (
                  <SpanBlock
                    key={scene.id}
                    {...lane}
                    span={scene}
                    list="scenes"
                    name="Scene"
                    onAdjust={adjust("scenes")}
                  >
                    {layoutName(scene.layout)}
                  </SpanBlock>
                ))}
              </Lane>
            )}
            {(markRows.length > 0 ? markRows : [[]]).map((row: Mark[], index) => (
              <Lane
                key={index}
                hint={markRows.length === 0 && "Draw on the video to point things out or hide them"}
              >
                {row.map((mark) => (
                  <SpanBlock
                    key={mark.id}
                    {...lane}
                    span={mark}
                    list="marks"
                    name={markName(mark.type)}
                    onAdjust={adjust("marks")}
                  >
                    {mark.type === "text" ? mark.text : markName(mark.type)}
                  </SpanBlock>
                ))}
              </Lane>
            ))}

            <div
              ref={playhead}
              className="pointer-events-none absolute inset-y-0 z-20 !mt-0 w-0.5 -translate-x-1/2 rounded-full bg-live before:absolute before:top-0 before:left-1/2 before:h-3 before:w-2.5 before:-translate-x-1/2 before:rounded-b-full before:bg-live"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

const WAVE_BARS = 600;

/** The sound's shape, so pauses and words can be seen while cutting. */
function Waveform({ loudness, durationMs }: { loudness: Loudness; durationMs: number }) {
  const path = useMemo(() => {
    const { levels, stepMs } = loudness;
    const sorted = Array.from(levels).sort((a, b) => a - b);
    const loud = sorted[Math.floor(sorted.length * 0.98)] || 1;
    const perBar = durationMs / WAVE_BARS;
    let d = "";
    for (let bar = 0; bar < WAVE_BARS; bar++) {
      const from = Math.floor((bar * perBar) / stepMs);
      const to = Math.max(from + 1, Math.floor(((bar + 1) * perBar) / stepMs));
      let peak = 0;
      for (let index = from; index < to && index < levels.length; index++) {
        peak = Math.max(peak, levels[index]);
      }
      const height = Math.max(0.04, Math.min(1, peak / loud)) * 0.8;
      d += `M${bar + 0.5} ${0.5 - height / 2}v${height}`;
    }
    return d;
  }, [loudness, durationMs]);
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WAVE_BARS} 1`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 z-10 size-full text-white/45"
    >
      <path
        d={path}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const laneHeight = (isTall: boolean) => (isTall ? "h-12" : "h-8");

function LaneName({
  icon,
  isTall = false,
  children,
}: {
  icon: ReactNode;
  isTall?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`${laneHeight(isTall)} flex items-center gap-2 [&_svg]:size-4`}>
      {icon}
      <span className="max-sm:sr-only">{children}</span>
    </span>
  );
}

function Lane({
  hint,
  onAdd,
  isTall = false,
  children,
}: {
  hint?: string | false;
  onAdd?: (event: { clientX: number }) => void;
  isTall?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      onClick={(event) => event.target === event.currentTarget && onAdd?.(event)}
      className={`relative rounded-lg bg-hover ${laneHeight(isTall)} ${onAdd ? "cursor-copy" : ""}`}
    >
      {hint && (
        <span className="pointer-events-none sticky left-0 flex h-full w-full items-center justify-center truncate px-3 text-sm text-soft">
          {hint}
        </span>
      )}
      {children}
    </div>
  );
}

const TONES = {
  clip: "text-on-accent outline-2 -outline-offset-2 outline-accent outline-solid aria-pressed:outline-4 aria-pressed:-outline-offset-4 aria-pressed:outline-ink",
  plain:
    "border-2 border-accent bg-panel text-accent-strong aria-pressed:bg-accent aria-pressed:text-on-accent",
};

function SpanBlock({
  span,
  list,
  name,
  tone = "plain",
  isFixed = false,
  durationMs,
  toMs,
  selection,
  onSelect,
  onAdjust,
  children,
}: {
  span: Span;
  list: NonNullable<Selection>["list"];
  name: string;
  tone?: keyof typeof TONES;
  /** Clips can't slide along: they are tied to their moment in the video. */
  isFixed?: boolean;
  durationMs: number;
  toMs: (pixels: number) => number;
  selection: Selection;
  onSelect: Select;
  onAdjust: (span: Span, part: SpanPart, deltaMs: number) => void;
  children: ReactNode;
}) {
  const select = () => onSelect({ list, id: span.id });
  const drag = (event: PointerEvent<HTMLElement>, part: SpanPart) => {
    select();
    startDrag(event, { onMove: (dx) => onAdjust(span, part, toMs(dx)) });
  };
  const edge = (part: "start" | "end") => (
    <span
      role="slider"
      tabIndex={0}
      aria-label={`${name} ${part}`}
      aria-valuemin={0}
      aria-valuemax={durationMs}
      aria-valuenow={Math.round(part === "start" ? span.startMs : span.endMs)}
      aria-valuetext={formatTime(part === "start" ? span.startMs : span.endMs)}
      onPointerDown={(event) => drag(event, part)}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -NUDGE_MS, ArrowRight: NUDGE_MS }[event.key];
        if (by) onAdjust(span, part, by);
      }}
      className={`absolute inset-y-0 flex w-3 cursor-ew-resize touch-none items-center justify-center ${part === "start" ? "left-0" : "right-0"} ${tone === "clip" ? `bg-accent ${part === "start" ? "rounded-l-lg" : "rounded-r-lg"}` : ""}`}
    >
      <span className="h-3.5 w-[3px] rounded-full bg-current opacity-45" />
    </span>
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selection?.id === span.id}
      aria-label={`${name} at ${formatTime(span.startMs)}`}
      style={{
        left: `${(span.startMs / durationMs) * 100}%`,
        width: `${((span.endMs - span.startMs) / durationMs) * 100}%`,
      }}
      onPointerDown={(event) => (isFixed ? select() : drag(event, "body"))}
      onKeyDown={(event) => event.key === "Enter" && select()}
      className={`absolute inset-y-0 flex touch-none items-center justify-center rounded-lg px-3.5 text-sm font-semibold tabular-nums ${TONES[tone]} ${isFixed ? "" : "cursor-grab active:cursor-grabbing"}`}
    >
      {edge("start")}
      <span className="pointer-events-none truncate">{children}</span>
      {edge("end")}
    </div>
  );
}

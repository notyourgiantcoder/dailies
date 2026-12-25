"use client";

import {
  AudioLines,
  Bookmark,
  Captions as CaptionsIcon,
  Check,
  Crop as CropIcon,
  FileText,
  LayoutDashboard,
  Minus,
  Pause,
  Play,
  Plus,
  Palette,
  PenTool,
  RectangleHorizontal,
  Redo2,
  Scissors,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Undo2,
  UserRound,
  X,
  ZoomIn,
} from "lucide-react";
import { nanoid } from "nanoid";
import { Tabs } from "radix-ui";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Playback } from "@/components/player/playback";
import { shapeOf, Stage } from "@/components/player/stage";
import { usePlaybackState } from "@/components/player/use-playback";
import { Button, IconButton } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { formatTime } from "@/lib/format";
import { findSilences, PACES } from "@/lib/silence";
import { scriptOf, wordsOf } from "@/lib/script";
import { WorkspaceMenu } from "@/components/ui/workspace-menu";
import { type Aspect, type Clip, type Edit, FULL_CROP, type MarkType } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { clamp, isShowing, splitClip, totalLength, toWatched } from "@/lib/timeline";
import type { Picture } from "@/render/background";
import type { Size } from "@/render/geometry";
import { planFrame, type Ratio } from "@/render/scene";
import { CanvasOverlay } from "./canvas-overlay";
import { ChatPanel } from "./chat-panel";
import { CropOverlay } from "./crop-overlay";
import { ASPECT_NAMES, MARKS, STICKY_TOOLS } from "./options";
import { BackgroundPanel } from "./panels/background-panel";
import { CameraPanel } from "./panels/camera-panel";
import { CaptionsPanel } from "./panels/captions-panel";
import { CutPanel } from "./panels/cut-panel";
import { EffectsPanel } from "./panels/effects-panel";
import { DrawPanel } from "./panels/draw-panel";
import { ItemPanel } from "./panels/item-panel";
import { LayoutPanel } from "./panels/layout-panel";
import { LooksPanel } from "./panels/looks-panel";
import { SoundPanel } from "./panels/sound-panel";
import { ZoomPanel } from "./panels/zoom-panel";
import { ScriptPanel } from "./script-panel";
import { useAssistant } from "./use-assistant";
import { useLoudness } from "./use-loudness";
import { usePlace } from "./use-place";
import { removeItem, type Selection, updateItem } from "./selection";
import { Timeline } from "./timeline";
import type { Editor } from "./use-editor";
import "./editor.css";

const NEW_MARK_MS = 3000;
const MAX_TIMELINE_SCALE = 12;
const NUDGE = 0.005;
const SKIP_MS = 5000;

/** What can sit to the right of the video. */
type SidePanel = "script" | "chat";
const SIDE_PANELS: { id: SidePanel; label: string; icon: ReactNode }[] = [
  { id: "script", label: "Script", icon: <FileText /> },
  { id: "chat", label: "Ask AI", icon: <Sparkles /> },
];

/** "00:05", as editors write it. */
const formatClock = (ms: number) => formatTime(ms).padStart(5, "0");

const STATUS_TEXT = {
  saved: "Saved",
  saving: "Saving…",
  failed: "Not saved. Check your connection.",
};

/** Stands in for the player when there's nothing to play. */
const NOTHING_TO_PLAY = new Playback([{ id: "still", startMs: 0, endMs: 0, speed: 1 }], 0);

type Props = {
  recording: Recording;
  editor: Editor;
  /** Buttons on the right of the bar: exporting, sharing and leaving. */
  actions: ReactNode;
  /** The video's name, with its menu for whoever owns it. */
  title: ReactNode;
  /** Has AI write the script from the video's sound. Given only to the owner. */
  onWriteScript?: () => Promise<void>;
} & (
  | { playback: Playback; clips: Clip[]; still?: undefined }
  | { playback?: undefined; clips?: undefined; still: Picture }
);

/** The whole editor: canvas, side panel and, for videos, a timeline. */
export function EditorShell({
  recording,
  editor,
  actions,
  playback,
  clips = [],
  still,
  title,
  onWriteScript,
}: Props) {
  const { edit, change, undo, redo, status } = editor;
  const { isPlaying, timeMs } = usePlaybackState(playback ?? NOTHING_TO_PLAY);
  const [selection, setSelection] = useState<Selection>(null);
  const [tool, setTool] = useState<MarkType | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [videoRatio, setVideoRatio] = useState<Ratio>({
    screen: recording.tracks.screen && 16 / 9,
    camera: recording.tracks.camera && 16 / 9,
  });
  const ratio: Ratio = still ? { screen: still.width / still.height } : videoRatio;
  const { durationMs } = recording;
  const isScreenshot = Boolean(still);
  const hasScreen = Boolean(recording.tracks.screen);
  const hasCamera = Boolean(recording.tracks.camera);
  // Without a screen there is nothing the pointer was on.
  const cursor = hasScreen ? recording.cursor : undefined;
  const moment = isScreenshot ? null : timeMs;
  const words = useMemo(() => scriptOf(recording.ai, edit.script), [recording.ai, edit.script]);
  const spoken = useMemo(() => wordsOf(recording.ai, edit.script), [recording.ai, edit.script]);
  const loudness = useLoudness(recording, !isScreenshot);
  const [tab, setTab] = useState(isScreenshot ? "draw" : "cut");
  const assistant = useAssistant(
    recording.id,
    editor,
    {
      durationMs,
      words: spoken,
      cursor,
      hasScreen,
      hasCamera,
      silences:
        loudness.status === "ready"
          ? (pace) => findSilences(loudness.loudness, PACES[pace])
          : undefined,
    },
    () => playback?.getState().timeMs ?? 0,
  );
  // Until someone picks, the script shows only where there's room for it beside the video.
  const isWide = useSyncExternalStore(watchWidth, isWideNow, () => true);
  const [sideChoice, setSideChoice] = useState<SidePanel | "closed" | null>(null);
  const side = isScreenshot ? "closed" : (sideChoice ?? (isWide ? "script" : "closed"));
  const [timelineScale, setTimelineScale] = useState(1);
  usePlace(recording.id, { timeMs, tab, side: sideChoice, timelineScale }, (place) => {
    setTab(place.tab);
    setSideChoice(place.side);
    setTimelineScale(Math.min(MAX_TIMELINE_SCALE, place.timelineScale));
    playback?.seek(place.timeMs);
  });

  const isPlacingZoom = selection?.list === "zooms" && !isPlaying;
  // While cropping or placing a zoom, the picture shows with nothing else in the way.
  const shown = useMemo<Edit>(
    () =>
      isCropping
        ? {
            ...edit,
            crop: FULL_CROP,
            marks: [],
            scenes: [],
            layout: hasScreen ? "screen" : "camera",
            frame: { ...edit.frame, window: "none", radius: 0 },
          }
        : isPlacingZoom && edit.layout === "both"
          ? { ...edit, layout: "screen" }
          : edit,
    [edit, isCropping, isPlacingZoom, hasScreen],
  );
  const shape = shapeOf(shown, ratio);

  const pickTool = (next: MarkType | null) => {
    playback?.pause();
    setTool(next === tool ? null : next);
    if (next) setSelection(null);
  };

  const splitHere = useCallback(() => {
    if (!playback) return;
    const next = splitClip(clips, playback.getState().timeMs, nanoid(8));
    if (next.length > clips.length) change((current) => ({ ...current, clips: next }));
  }, [playback, clips, change]);

  const removeSelected = useCallback(() => {
    if (!selection || (selection.list === "clips" && clips.length < 2)) return;
    change((current) =>
      removeItem(selection.list === "clips" ? { ...current, clips } : current, selection),
    );
    setSelection(null);
  }, [selection, clips, change]);

  useEffect(() => {
    const nudge = (x: number, y: number) => {
      if (selection?.list !== "marks") return false;
      change((current) => {
        const mark = current.marks.find(({ id }) => id === selection.id);
        if (!mark) return current;
        const moved = { x: clamp(mark.x + x, -1, 2), y: clamp(mark.y + y, -1, 2) };
        return updateItem(current, "marks", mark.id, moved);
      });
      return true;
    };
    const keys: Record<string, () => void> = {
      " ": () => playback?.toggle(),
      s: splitHere,
      Delete: removeSelected,
      Backspace: removeSelected,
      Escape: () => {
        setTool(null);
        setIsCropping(false);
        setSelection(null);
      },
      ArrowLeft: () => nudge(-NUDGE, 0) || playback?.skip(-SKIP_MS),
      ArrowRight: () => nudge(NUDGE, 0) || playback?.skip(SKIP_MS),
      ArrowUp: () => nudge(0, -NUDGE),
      ArrowDown: () => nudge(0, NUDGE),
    };
    // Screenshots have no playback or cuts, so letters pick drawing tools, as in other editors.
    if (isScreenshot) {
      keys.v = () => setTool(null);
      for (const { value, key } of MARKS) {
        keys[key] = () => {
          setTool(value);
          setSelection(null);
          setTab("draw");
        };
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input:not([type=range]), textarea, [role=dialog]")) return;
      if (event.metaKey || event.ctrlKey) {
        if (event.key.toLowerCase() !== "z") return;
        event.preventDefault();
        return event.shiftKey ? redo() : undo();
      }
      // These keys already do something on a focused control.
      const isArrow = event.key.startsWith("Arrow");
      if (isArrow && target.closest("[role=slider], [role=tab], input")) return;
      if (event.key === " " && target.closest("button, a")) return;
      const action = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playback, change, undo, redo, selection, splitHere, removeSelected, isScreenshot]);

  const overlay = (size: Size) => {
    const frame = planFrame(shown, size, ratio, moment, {
      ignoreZoom: isPlacingZoom || isCropping,
    });
    if (isCropping) {
      return (
        <CropOverlay
          crop={edit.crop}
          view={frame.view}
          onChange={(crop) => change((current) => ({ ...current, crop }))}
        />
      );
    }
    const startMs = Math.min(timeMs, Math.max(0, durationMs - 1000));
    return (
      <CanvasOverlay
        size={size}
        frame={frame}
        edit={edit}
        change={change}
        timeMs={timeMs}
        selection={selection}
        onSelect={setSelection}
        tool={tool}
        onDrawn={() =>
          setTool((current) => (current && STICKY_TOOLS.includes(current) ? current : null))
        }
        newMarkTime={{ startMs, endMs: Math.min(startMs + NEW_MARK_MS, durationMs) }}
        marks={
          moment === null
            ? edit.marks
            : isPlaying
              ? []
              : edit.marks.filter((mark) => isShowing(mark, moment))
        }
      />
    );
  };

  const tabs = [
    !isScreenshot && {
      id: "cut",
      label: "Cut",
      icon: <Scissors />,
      panel: playback && (
        <CutPanel
          clips={clips}
          hasCuts={edit.clips.length > 0}
          change={change}
          playback={playback}
          words={words}
          loudness={loudness}
          canDeleteClip={selection?.list === "clips" && clips.length > 1}
          onDeleteClip={removeSelected}
        />
      ),
    },
    hasScreen &&
      hasCamera && {
        id: "layout",
        label: "Layout",
        icon: <LayoutDashboard />,
        panel: (
          <LayoutPanel
            edit={edit}
            change={change}
            playback={playback}
            durationMs={durationMs}
            hasScreen={hasScreen}
            hasCamera={hasCamera}
            onSelect={setSelection}
          />
        ),
      },
    !isScreenshot && {
      id: "zoom",
      label: "Zoom",
      icon: <ZoomIn />,
      panel: playback && (
        <ZoomPanel
          edit={edit}
          change={change}
          playback={playback}
          durationMs={durationMs}
          onSelect={setSelection}
          cursor={cursor}
        />
      ),
    },
    {
      id: "style",
      label: "Style",
      icon: <Palette />,
      panel: <BackgroundPanel recordingId={recording.id} edit={edit} change={change} />,
    },
    hasCamera && {
      id: "camera",
      label: "Camera",
      icon: <UserRound />,
      panel: (
        <CameraPanel
          edit={edit}
          change={change}
          hasScreen={hasScreen}
          stage={{ width: shape, height: 1 }}
        />
      ),
    },
    hasCamera && {
      id: "effects",
      label: "Camera effects",
      icon: <Sparkles />,
      panel: (
        <EffectsPanel
          recording={recording}
          edit={edit}
          change={change}
          playback={playback}
          onSelect={setSelection}
        />
      ),
    },
    !isScreenshot && {
      id: "subtitles",
      label: "Subtitles",
      icon: <CaptionsIcon />,
      panel: (
        <CaptionsPanel
          edit={edit}
          change={change}
          notes={recording.ai}
          hasWords={words.length > 0}
        />
      ),
    },
    !isScreenshot && {
      id: "audio",
      label: "Audio",
      icon: <AudioLines />,
      panel: <SoundPanel edit={edit} change={change} />,
    },
    {
      id: "draw",
      label: "Draw",
      icon: <PenTool />,
      panel: <DrawPanel tool={tool} onTool={pickTool} isScreenshot={isScreenshot} />,
    },
    {
      id: "looks",
      label: "Looks",
      icon: <Bookmark />,
      panel: <LooksPanel edit={edit} change={change} />,
    },
  ].filter((tab) => tab !== false);

  const activeTab = tabs.some(({ id }) => id === tab) ? tab : tabs[0].id;
  const hasItemPanel =
    selection &&
    (selection.list === "clips" || edit[selection.list].some(({ id }) => id === selection.id));

  const scaleFill = `${((timelineScale - 1) / (MAX_TIMELINE_SCALE - 1)) * 100}%`;
  const watchedMs = toWatched(clips, timeMs);
  const transport = (
    <div className="@container border-t border-line bg-panel">
      {/* The side columns never get narrower than what they hold, so nothing can spill into the
          middle. Narrow, the three groups sit side by side and wrap onto a second row instead. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5 @max-lg:flex @max-lg:flex-wrap @max-lg:justify-between @max-lg:gap-2 @max-lg:px-3">
        <div className="flex items-center gap-1">
          {playback && (
            <span className="mr-1.5 text-[0.9375rem] font-medium whitespace-nowrap tabular-nums">
              {formatClock(watchedMs)}
              <span className="text-soft @max-2xl:hidden">
                {" "}
                / {formatClock(totalLength(clips))}
              </span>
            </span>
          )}
          {isCropping ? (
            <>
              <Button onClick={() => change((current) => ({ ...current, crop: FULL_CROP }))}>
                Reset
              </Button>
              <Button variant="accent" onClick={() => setIsCropping(false)}>
                <Check /> Done <span className="@max-3xl:hidden">cropping</span>
              </Button>
            </>
          ) : (
            <>
              <Select
                label="Shape of the video"
                value={edit.aspect}
                onChange={(aspect) => change((current) => ({ ...current, aspect }))}
                choices={ASPECT_NAMES.map(({ value, label, detail }) => ({
                  value,
                  label,
                  detail,
                  icon: <ShapeIcon aspect={value} />,
                }))}
                chevronClassName="@max-3xl:hidden"
                className="h-9 !border-transparent !bg-transparent px-2.5 hover:!bg-hover data-[state=open]:!bg-hover"
              >
                <span title="Shape of the video" className="flex items-center gap-2">
                  <RectangleHorizontal className="size-4 text-soft" />
                  <span className="@max-3xl:sr-only">
                    {ASPECT_NAMES.find(({ value }) => value === edit.aspect)?.label}
                  </span>
                </span>
              </Select>
              <Button
                className="h-9 shrink-0 !rounded-xl !px-3 text-sm"
                onClick={() => {
                  pickTool(null);
                  setSelection(null);
                  setIsCropping(true);
                }}
              >
                <CropIcon /> <span className="@max-3xl:sr-only">Crop</span>
              </Button>
            </>
          )}
        </div>

        {playback && (
          <div className="flex items-center gap-1">
            <IconButton
              label="Back to the start"
              onClick={() => playback.seek(clips[0]?.startMs ?? 0)}
              className="@max-sm:hidden"
            >
              <SkipBack fill="currentColor" />
            </IconButton>
            <button
              type="button"
              aria-label={isPlaying ? "Pause" : "Play"}
              title={isPlaying ? "Pause (space)" : "Play (space)"}
              onClick={playback.toggle}
              className="glossy grid size-11 place-items-center rounded-full [&_svg]:size-5"
            >
              {isPlaying ? (
                <Pause fill="currentColor" />
              ) : (
                <Play fill="currentColor" className="translate-x-px" />
              )}
            </button>
            <IconButton
              label="Skip to the end"
              onClick={() => playback.seek(Math.max(0, (clips.at(-1)?.endMs ?? 1) - 1))}
              className="@max-sm:hidden"
            >
              <SkipForward fill="currentColor" />
            </IconButton>
          </div>
        )}

        <div className="flex items-center justify-end gap-1">
          {playback && (
            <>
              {/* Splitting and deleting work on clips, so they step aside while the crop is set. */}
              {!isCropping && (
                <>
                  <Button
                    onClick={splitHere}
                    title="Split the clip here (S)"
                    className="h-9 shrink-0 !rounded-xl !px-3 text-sm"
                  >
                    <Scissors /> <span className="@max-3xl:sr-only">Split</span>
                  </Button>
                  <IconButton
                    label="Delete the selected item"
                    onClick={removeSelected}
                    disabled={!selection || (selection.list === "clips" && clips.length < 2)}
                    className="size-9"
                  >
                    <Trash2 />
                  </IconButton>
                  <span aria-hidden className="mx-1.5 h-6 w-px bg-line @max-2xl:hidden" />
                </>
              )}
              <label className="flex w-36 shrink-0 items-center gap-1.5 text-soft @max-2xl:hidden">
                <button
                  type="button"
                  aria-label="Zoom the timeline out"
                  onClick={() => setTimelineScale((scale) => Math.max(1, scale - 1))}
                  className="grid size-6 place-items-center rounded-md hover:bg-hover hover:text-ink"
                >
                  <Minus className="size-4" />
                </button>
                <span className="sr-only">Timeline zoom</span>
                <input
                  type="range"
                  className="range"
                  min={1}
                  max={MAX_TIMELINE_SCALE}
                  step={0.1}
                  value={timelineScale}
                  style={{ "--fill": scaleFill } as React.CSSProperties}
                  onChange={(event) => setTimelineScale(event.target.valueAsNumber)}
                />
                <button
                  type="button"
                  aria-label="Zoom the timeline in"
                  onClick={() =>
                    setTimelineScale((scale) => Math.min(MAX_TIMELINE_SCALE, scale + 1))
                  }
                  className="grid size-6 place-items-center rounded-md hover:bg-hover hover:text-ink"
                >
                  <Plus className="size-4" />
                </button>
              </label>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="studio relative isolate flex min-h-dvh flex-col text-ink lg:h-dvh">
      <div className="calm fixed inset-0 -z-10" />
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
        <WorkspaceMenu />
        <div className="flex min-w-0 flex-1">{title}</div>
        <span role="status" className="flex items-center gap-1.5 text-sm text-soft max-sm:hidden">
          <span
            data-status={status}
            className="size-1.5 rounded-full bg-[#2f9e44] data-[status=failed]:bg-live data-[status=saving]:animate-pulse data-[status=saving]:bg-soft"
          />
          {STATUS_TEXT[status]}
        </span>
        <div className="flex">
          <IconButton label="Undo" onClick={undo} disabled={!editor.canUndo} className="size-9">
            <Undo2 />
          </IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!editor.canRedo} className="size-9">
            <Redo2 />
          </IconButton>
        </div>
        {!isScreenshot && (
          <div className="flex gap-1">
            {SIDE_PANELS.map(({ id, label, icon }) => (
              <Button
                key={id}
                aria-pressed={side === id}
                onClick={() => setSideChoice(side === id ? "closed" : id)}
                title={label}
                className="aria-pressed:bg-accent/10 aria-pressed:text-accent-strong max-sm:!px-3"
              >
                {icon} <span className="max-sm:sr-only">{label}</span>
              </Button>
            ))}
          </div>
        )}
        {/* On a phone these take a row of their own under the title. */}
        <div className="flex items-center gap-2 max-sm:basis-full max-sm:justify-end">
          {actions}
        </div>
      </header>

      <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.25rem] border border-line bg-panel shadow-[0_30px_80px_-40px_rgb(20_22_28/0.45)] max-lg:overflow-visible">
        <Tabs.Root
          value={activeTab}
          onValueChange={(next) => {
            setTab(next);
            setSelection(null);
          }}
          orientation="vertical"
          className={`grid min-h-0 flex-1 max-lg:flex max-lg:flex-col lg:grid-rows-[minmax(0,1fr)] ${
            side !== "closed"
              ? "lg:grid-cols-[4.25rem_19.5rem_minmax(0,1fr)_20rem]"
              : "lg:grid-cols-[4.25rem_19.5rem_minmax(0,1fr)]"
          }`}
        >
          <Tabs.List
            aria-label="Tools"
            className="scroll-slim flex gap-1.5 border-line p-2.5 max-lg:order-2 max-lg:overflow-x-auto max-lg:border-t lg:flex-col lg:items-center lg:border-r"
          >
            {tabs.map(({ id, label, icon }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                aria-label={label}
                className="group relative grid size-11 shrink-0 place-items-center rounded-xl text-soft transition-colors hover:bg-hover hover:text-ink data-[state=active]:bg-accent data-[state=active]:text-on-accent data-[state=active]:shadow-[0_6px_16px_-6px_rgb(20_22_28/0.7)] [&_svg]:size-5"
              >
                {icon}
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-full z-50 ml-2.5 -translate-y-1/2 rounded-lg bg-ink px-2 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-opacity delay-150 group-hover:opacity-100 max-lg:hidden"
                >
                  {label}
                </span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          <aside
            aria-label="Settings"
            className="scroll-slim min-h-0 overflow-y-auto border-line p-5 max-lg:order-3 max-lg:border-t lg:border-r"
          >
            {hasItemPanel ? (
              <div className="space-y-6">
                {activeTab === "draw" && (
                  <DrawPanel tool={tool} onTool={pickTool} isScreenshot={isScreenshot} />
                )}
                <ItemPanel
                  recording={recording}
                  edit={{ ...edit, clips }}
                  change={change}
                  selection={selection}
                  onSelect={setSelection}
                  isScreenshot={isScreenshot}
                  cursor={cursor}
                />
              </div>
            ) : (
              tabs.map(({ id, panel }) => (
                <Tabs.Content key={id} value={id} className="focus-visible:outline-none">
                  {panel}
                </Tabs.Content>
              ))
            )}
          </aside>

          <div className="flex min-h-0 min-w-0 flex-col bg-[#f4f6ef] max-lg:order-1">
            <div className="grid w-full flex-1 place-items-center p-6 [container-type:size] max-lg:h-[min(56dvh,75vw)] max-lg:flex-none max-lg:p-3">
              <div
                style={{ aspectRatio: shape, width: `min(100cqw, 100cqh * ${shape})` }}
                className="relative overflow-hidden rounded-2xl shadow-[0_24px_60px_-24px_rgb(52_28_130/0.4)] ring-1 ring-black/5"
              >
                <Stage
                  recording={recording}
                  edit={shown}
                  playback={playback}
                  still={still}
                  isEditing
                  ignoreZoom={isPlacingZoom || isCropping}
                  onRatio={setVideoRatio}
                >
                  {overlay}
                </Stage>
              </div>
            </div>
            {transport}
          </div>

          {side !== "closed" && playback && (
            <aside
              aria-label={side === "script" ? "Script" : "Ask AI"}
              className="flex min-h-0 flex-col overflow-hidden border-line bg-panel max-lg:order-4 max-lg:h-[30rem] max-lg:border-t lg:border-l"
            >
              <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
                <div className="flex flex-1 gap-1 rounded-xl bg-hover p-1">
                  {SIDE_PANELS.map(({ id, label, icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={side === id}
                      onClick={() => setSideChoice(id)}
                      className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-soft transition-colors hover:text-ink aria-pressed:bg-panel aria-pressed:text-accent-strong aria-pressed:shadow-sm [&_svg]:size-4"
                    >
                      {icon} {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Close this panel"
                  onClick={() => setSideChoice("closed")}
                  className="grid size-8 place-items-center rounded-lg text-soft hover:bg-hover hover:text-ink [&_svg]:size-4"
                >
                  <X />
                </button>
              </header>
              {side === "script" ? (
                <ScriptPanel
                  words={words}
                  notes={recording.ai}
                  clips={clips}
                  hasSubtitles={edit.captions.isOn}
                  change={change}
                  playback={playback}
                  onWrite={onWriteScript}
                />
              ) : (
                <ChatPanel
                  assistant={assistant}
                  editor={editor}
                  hasWords={words.length > 0}
                  hasCamera={hasCamera}
                />
              )}
            </aside>
          )}
        </Tabs.Root>

        {playback && (
          <Timeline
            recording={recording}
            edit={edit}
            change={change}
            clips={clips}
            playback={playback}
            selection={selection}
            onSelect={setSelection}
            cursor={cursor}
            scale={timelineScale}
            hasScenes={hasScreen && hasCamera}
            hasCamera={hasCamera}
            loudness={loudness.status === "ready" ? loudness.loudness : null}
          />
        )}
      </div>
    </div>
  );
}

const WIDE = "(min-width: 64rem)";

function watchWidth(onChange: () => void) {
  const query = matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isWideNow() {
  return matchMedia(WIDE).matches;
}

const SHAPES: Record<Aspect, string> = {
  auto: "16 / 10",
  wide: "16 / 9",
  vertical: "9 / 16",
  square: "1 / 1",
  classic: "4 / 3",
  tall: "3 / 4",
};

/** A small outline of each shape, so the list reads at a glance. */
function ShapeIcon({ aspect }: { aspect: Aspect }) {
  const [width, height] = SHAPES[aspect].split(" / ").map(Number);
  const isTall = height > width;
  return (
    <span aria-hidden className="grid size-[1.125rem] shrink-0 place-items-center">
      <span
        style={{ aspectRatio: SHAPES[aspect] }}
        className={`rounded-[3px] border-[1.5px] border-current text-soft ${isTall ? "h-full" : "w-full"} ${aspect === "auto" ? "border-dashed" : ""}`}
      />
    </span>
  );
}

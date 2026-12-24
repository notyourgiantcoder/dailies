"use client";

import {
  AudioLines,
  Bookmark,
  Captions as CaptionsIcon,
  Check,
  Crop as CropIcon,
  FileText,
  LayoutDashboard,
  Palette,
  PenTool,
  RectangleHorizontal,
  Redo2,
  Scissors,
  Undo2,
  UserRound,
  ZoomIn,
} from "lucide-react";
import { nanoid } from "nanoid";
import Link from "next/link";
import { Tabs } from "radix-ui";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Playback } from "@/components/player/playback";
import { shapeOf, Stage } from "@/components/player/stage";
import { usePlaybackState } from "@/components/player/use-playback";
import { Button, IconButton } from "@/components/ui/button";
import { wordsOf } from "@/lib/words";
import { Mark as Logo } from "@/components/ui/mark";
import { Title } from "@/components/watch/title";
import { type Aspect, type Clip, type Edit, FULL_CROP, type MarkType } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { clamp, isShowing, splitClip } from "@/lib/timeline";
import type { Picture } from "@/render/background";
import type { Size } from "@/render/geometry";
import { planFrame, type Ratio } from "@/render/scene";
import { CanvasOverlay } from "./canvas-overlay";
import { CropOverlay } from "./crop-overlay";
import { ASPECT_NAMES, MARKS, STICKY_TOOLS } from "./options";
import { BackgroundPanel } from "./panels/background-panel";
import { CameraPanel } from "./panels/camera-panel";
import { CaptionsPanel } from "./panels/captions-panel";
import { CutPanel } from "./panels/cut-panel";
import { DrawPanel } from "./panels/draw-panel";
import { ItemPanel } from "./panels/item-panel";
import { LayoutPanel } from "./panels/layout-panel";
import { LooksPanel } from "./panels/looks-panel";
import { SoundPanel } from "./panels/sound-panel";
import { ZoomPanel } from "./panels/zoom-panel";
import { ScriptPanel } from "./script-panel";
import { useLoudness } from "./use-loudness";
import { removeItem, type Selection, updateItem } from "./selection";
import { Timeline } from "./timeline";
import type { Editor } from "./use-editor";
import "./editor.css";

const NEW_MARK_MS = 3000;
const NUDGE = 0.005;
const SKIP_MS = 5000;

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
  onTitle?: (title: string) => void;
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
  onTitle,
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
  const moment = isScreenshot ? null : timeMs;
  const words = useMemo(() => wordsOf(recording.ai), [recording.ai]);
  const loudness = useLoudness(recording, !isScreenshot);
  const [tab, setTab] = useState(isScreenshot ? "draw" : "cut");
  const [isScriptOpen, setIsScriptOpen] = useState(!isScreenshot);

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
      s: () => {
        if (!playback) return;
        const next = splitClip(clips, playback.getState().timeMs, nanoid(8));
        if (next.length > clips.length) change((current) => ({ ...current, clips: next }));
      },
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
  }, [playback, clips, change, undo, redo, selection, removeSelected, isScreenshot]);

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
          cursor={recording.cursor}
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

  return (
    <div className="studio relative isolate flex min-h-dvh flex-col gap-3 px-3 pb-3 text-ink lg:h-dvh">
      <div className="room fixed inset-0 -z-10" />
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-3">
        <Link href="/library" aria-label="Library" className="rounded-md">
          <Logo className="size-10" />
        </Link>
        <div className="min-w-0 flex-1">
          <Title
            key={recording.title}
            recordingId={recording.id}
            title={recording.title}
            isOwner={Boolean(onTitle)}
            isSmall
            onSaved={onTitle}
          />
        </div>
        <span role="status" className="text-sm text-soft max-sm:hidden">
          {STATUS_TEXT[status]}
        </span>
        <div className="flex">
          <IconButton label="Undo" onClick={undo} disabled={!editor.canUndo}>
            <Undo2 />
          </IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!editor.canRedo}>
            <Redo2 />
          </IconButton>
        </div>
        {!isScreenshot && (
          <Button
            aria-pressed={isScriptOpen}
            onClick={() => setIsScriptOpen(!isScriptOpen)}
            className="aria-pressed:bg-hover aria-pressed:text-accent-strong"
          >
            <FileText /> Script
          </Button>
        )}
        <div className="flex gap-2">{actions}</div>
      </header>

      <Tabs.Root
        value={activeTab}
        onValueChange={(next) => {
          setTab(next);
          setSelection(null);
        }}
        orientation="vertical"
        className={`grid min-h-0 flex-1 gap-3 max-lg:contents ${
          isScriptOpen && !isScreenshot
            ? "lg:grid-cols-[4.25rem_19.5rem_minmax(0,1fr)_20rem]"
            : "lg:grid-cols-[4.25rem_19.5rem_minmax(0,1fr)]"
        }`}
      >
        <Tabs.List
          aria-label="Tools"
          className="mat scroll-slim flex gap-1 overflow-auto p-1.5 max-lg:order-2 lg:flex-col"
        >
          {tabs.map(({ id, label, icon }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              className="flex min-w-14 shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[0.6875rem] font-semibold text-soft transition-colors hover:bg-hover hover:text-ink data-[state=active]:bg-accent data-[state=active]:text-on-accent [&_svg]:size-5"
            >
              {icon}
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <aside
          aria-label="Settings"
          className="mat scroll-slim min-h-0 overflow-y-auto p-5 max-lg:order-3"
        >
          {hasItemPanel ? (
            <div className="space-y-6">
              {activeTab === "draw" && (
                <DrawPanel tool={tool} onTool={pickTool} isScreenshot={isScreenshot} />
              )}
              <ItemPanel
                edit={{ ...edit, clips }}
                change={change}
                selection={selection}
                onSelect={setSelection}
                isScreenshot={isScreenshot}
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

        <div className="flex min-h-0 min-w-0 flex-col items-center gap-3 max-lg:order-1">
          <div className="grid w-full flex-1 place-items-center [container-type:size] max-lg:h-[min(56dvh,75vw)] max-lg:flex-none">
            <div
              style={{ aspectRatio: shape, width: `min(100cqw, 100cqh * ${shape})` }}
              className="relative overflow-hidden rounded-2xl shadow-[0_24px_60px_-24px_rgb(52_28_130/0.35)]"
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
          <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
            {isCropping ? (
              <>
                <Button onClick={() => change((current) => ({ ...current, crop: FULL_CROP }))}>
                  Reset
                </Button>
                <Button variant="accent" onClick={() => setIsCropping(false)}>
                  <Check /> Done cropping
                </Button>
              </>
            ) : (
              <>
                <label className="relative flex items-center">
                  <span className="sr-only">Canvas size</span>
                  <RectangleHorizontal className="pointer-events-none absolute left-3 size-4 text-soft" />
                  <select
                    aria-label="Shape of the video"
                    value={edit.aspect}
                    onChange={(event) =>
                      change((current) => ({ ...current, aspect: event.target.value as Aspect }))
                    }
                    className="field h-9 !w-auto !rounded-xl !pl-9 text-sm font-medium"
                  >
                    {ASPECT_NAMES.map(({ value, label, detail }) => (
                      <option key={value} value={value}>
                        {label}, {detail}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="outline"
                  className="h-9"
                  onClick={() => {
                    pickTool(null);
                    setSelection(null);
                    setIsCropping(true);
                  }}
                >
                  <CropIcon /> Crop
                </Button>
              </>
            )}
          </div>
        </div>

        {isScriptOpen && playback && (
          <ScriptPanel
            words={words}
            notes={recording.ai}
            clips={clips}
            change={change}
            playback={playback}
            onClose={() => setIsScriptOpen(false)}
          />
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
          hasScenes={hasScreen && hasCamera}
          loudness={loudness.status === "ready" ? loudness.loudness : null}
        />
      )}
    </div>
  );
}

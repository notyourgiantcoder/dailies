"use client";

import {
  AudioLines,
  Bookmark,
  Check,
  Crop as CropIcon,
  Image as ImageIcon,
  MousePointer2,
  Redo2,
  Undo2,
  UserRound,
} from "lucide-react";
import { nanoid } from "nanoid";
import Link from "next/link";
import { Tabs } from "radix-ui";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Playback } from "@/components/player/playback";
import { shapeOf, Stage } from "@/components/player/stage";
import { usePlaybackState } from "@/components/player/use-playback";
import { Button, IconButton } from "@/components/ui/button";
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
import { ASPECT_NAMES, MARKS } from "./options";
import { BackgroundPanel } from "./panels/background-panel";
import { CameraPanel } from "./panels/camera-panel";
import { ItemPanel } from "./panels/item-panel";
import { LooksPanel } from "./panels/looks-panel";
import { SoundPanel } from "./panels/sound-panel";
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
      const action = keys[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playback, clips, change, undo, redo, selection, removeSelected]);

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
        onDrawn={() => setTool(null)}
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
    {
      id: "background",
      label: "Background",
      icon: <ImageIcon />,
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
      id: "sound",
      label: "Sound",
      icon: <AudioLines />,
      panel: <SoundPanel edit={edit} change={change} />,
    },
    {
      id: "looks",
      label: "Looks",
      icon: <Bookmark />,
      panel: <LooksPanel edit={edit} change={change} />,
    },
  ].filter((tab) => tab !== false);

  return (
    <div className="relative isolate flex min-h-dvh flex-col gap-4 px-3 pb-4 text-ink sm:px-5 lg:h-dvh">
      <div className="room fixed inset-0 -z-10" />
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-3">
        <Link href="/library" aria-label="Library" className="rounded-md">
          <Logo className="size-8" />
        </Link>
        <div className="min-w-0 flex-1">
          <Title
            recordingId={recording.id}
            title={recording.title}
            isOwner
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
        <div className="flex gap-2">{actions}</div>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 max-lg:contents lg:grid-cols-[minmax(0,1fr)_21.5rem]">
        <div className="flex min-h-0 min-w-0 flex-col items-center gap-3">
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
          <div className="flex max-w-full flex-wrap items-center justify-center gap-3">
            {isCropping ? (
              <div className="hardware flex gap-1 rounded-2xl p-1.5">
                <Button onClick={() => change((current) => ({ ...current, crop: FULL_CROP }))}>
                  Reset
                </Button>
                <Button variant="accent" onClick={() => setIsCropping(false)}>
                  <Check /> Done cropping
                </Button>
              </div>
            ) : (
              <div
                role="toolbar"
                aria-label="Draw on the picture"
                className="hardware scroll-slim flex gap-0.5 overflow-x-auto rounded-2xl p-1.5"
              >
                <ToolButton label="Select" isOn={!tool} onClick={() => pickTool(null)}>
                  <MousePointer2 />
                </ToolButton>
                {MARKS.map(({ value, label, icon }) => (
                  <ToolButton
                    key={value}
                    label={label}
                    isOn={tool === value}
                    onClick={() => pickTool(value)}
                  >
                    {icon}
                  </ToolButton>
                ))}
                <span className="mx-1 my-2 w-px shrink-0 bg-line" />
                <ToolButton
                  label="Crop"
                  isOn={false}
                  onClick={() => {
                    pickTool(null);
                    setSelection(null);
                    setIsCropping(true);
                  }}
                >
                  <CropIcon />
                </ToolButton>
              </div>
            )}
            <select
              aria-label="Shape of the video"
              value={edit.aspect}
              onChange={(event) =>
                change((current) => ({ ...current, aspect: event.target.value as Aspect }))
              }
              className="field h-[3.25rem] !w-auto !rounded-2xl font-medium"
            >
              {ASPECT_NAMES.map(({ value, label, detail }) => (
                <option key={value} value={value}>
                  {label}, {detail}
                </option>
              ))}
            </select>
          </div>
        </div>

        <aside
          aria-label="Settings"
          className="mat scroll-slim min-h-0 overflow-y-auto p-5 max-lg:order-last"
        >
          {selection &&
          (selection.list === "clips" ||
            edit[selection.list].some(({ id }) => id === selection.id)) ? (
            <ItemPanel
              edit={{ ...edit, clips }}
              change={change}
              selection={selection}
              onSelect={setSelection}
              isScreenshot={isScreenshot}
            />
          ) : (
            <Tabs.Root defaultValue="background">
              <Tabs.List aria-label="Settings" className="-mx-1 mb-5 flex justify-between gap-1">
                {tabs.map(({ id, label, icon }) => (
                  <Tabs.Trigger
                    key={id}
                    value={id}
                    className="flex flex-auto flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-medium text-soft transition-colors hover:bg-hover hover:text-ink data-[state=active]:bg-hover data-[state=active]:text-accent-strong [&_svg]:size-5"
                  >
                    {icon}
                    {label}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              {tabs.map(({ id, panel }) => (
                <Tabs.Content key={id} value={id} className="focus-visible:outline-none">
                  {panel}
                </Tabs.Content>
              ))}
            </Tabs.Root>
          )}
        </aside>
      </div>

      {playback && (
        <Timeline
          edit={edit}
          change={change}
          clips={clips}
          durationMs={durationMs}
          playback={playback}
          selection={selection}
          onSelect={setSelection}
          hasScenes={hasScreen && hasCamera}
        />
      )}
    </div>
  );
}

function ToolButton({
  label,
  isOn,
  onClick,
  children,
}: {
  label: string;
  isOn: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <IconButton
      label={label}
      aria-pressed={isOn}
      onClick={onClick}
      className="!rounded-xl aria-pressed:bg-accent aria-pressed:text-on-accent"
    >
      {children}
    </IconButton>
  );
}

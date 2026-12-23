"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import { startDrag } from "@/components/ui/start-drag";
import { mediaPath } from "@/lib/api";
import type { Edit, Recording } from "@/lib/recording";
import { clamp, zoomAt, zoomTransform } from "@/lib/timeline";
import { cameraLimits, layoutBoxes } from "./layout";
import type { Playback } from "./playback";

const BOX = "absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-black";
const GLIDE =
  "transition-[left,top,width,aspect-ratio,border-radius,opacity] duration-500 ease-[cubic-bezier(0.3,0,0.1,1)]";

type StageProps = {
  recording: Recording;
  edit: Edit;
  playback: Playback;
  /** Lets the camera be dragged. */
  onMoveCamera?: (x: number, y: number) => void;
  /** Set while a zoom is selected: clicking the video picks where it zooms. */
  onPickFocus?: (x: number, y: number) => void;
};

/** Draws the recording with its edits applied. Used for watching and for editing. */
export function Stage({ recording, edit, playback, onMoveCamera, onPickFocus }: StageProps) {
  const hasScreen = Boolean(recording.tracks.screen);
  const hasCamera = Boolean(recording.tracks.camera);
  const layout = !hasScreen ? "camera" : !hasCamera ? "screen" : edit.layout;

  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<HTMLVideoElement>(null);
  const [ratios, setRatios] = useState({ screen: 16 / 9, camera: 16 / 9 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const main = screenRef.current ?? cameraRef.current;
    if (!main) return;
    return playback.attach(main, screenRef.current ? cameraRef.current : null);
  }, [playback]);

  // Written straight to the element: re-rendering React 60 times a second would stutter.
  useEffect(
    () =>
      playback.onFrame((timeMs) => {
        const zoomed = layout === "camera" ? cameraRef.current : screenRef.current;
        const other = layout === "camera" ? screenRef.current : cameraRef.current;
        if (zoomed) zoomed.style.transform = zoomTransform(zoomAt(edit.zooms, timeMs));
        if (other) other.style.transform = "";
      }),
    [playback, edit.zooms, layout],
  );

  const readRatio = (kind: "screen" | "camera", video: HTMLVideoElement) => {
    if (!video.videoWidth) return;
    setRatios((current) => ({ ...current, [kind]: video.videoWidth / video.videoHeight }));
  };

  const dragCamera = (event: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current?.getBoundingClientRect();
    if (!stage || !onMoveCamera || layout !== "both") return;
    const { x, y } = edit.camera;
    const limits = cameraLimits(edit.camera);
    setIsDragging(true);
    startDrag(event, {
      onMove: (dx, dy) =>
        onMoveCamera(
          clamp(x + dx / stage.width, limits.minX, limits.maxX),
          clamp(y + dy / stage.height, limits.minY, limits.maxY),
        ),
      onEnd: () => setIsDragging(false),
    });
  };

  const boxes = layoutBoxes(layout, edit, ratios);
  const canDrag = Boolean(onMoveCamera) && layout === "both";
  const video = "size-full origin-top-left object-cover";

  return (
    <div
      ref={stageRef}
      className="relative aspect-video w-full overflow-hidden [container-type:size]"
    >
      {hasScreen && (
        <div
          style={boxes.screen}
          className={`${BOX} ${GLIDE} ${onPickFocus ? "cursor-crosshair" : ""}`}
          onClick={(event) => {
            if (!onPickFocus) return playback.toggle();
            const box = event.currentTarget.getBoundingClientRect();
            onPickFocus(
              (event.clientX - box.left) / box.width,
              (event.clientY - box.top) / box.height,
            );
          }}
        >
          <video
            ref={screenRef}
            src={mediaPath(recording.id, "screen")}
            className={video}
            preload="auto"
            playsInline
            onLoadedMetadata={(event) => readRatio("screen", event.currentTarget)}
          />
        </div>
      )}
      {hasCamera && (
        <div
          style={boxes.camera}
          onPointerDown={dragCamera}
          onClick={canDrag ? undefined : playback.toggle}
          className={`${BOX} ${isDragging ? "" : GLIDE} ${
            canDrag ? "cursor-grab touch-none ring-ink hover:ring-2 active:cursor-grabbing" : ""
          }`}
        >
          <video
            ref={cameraRef}
            src={mediaPath(recording.id, "camera")}
            className={video}
            preload="auto"
            playsInline
            muted={hasScreen}
            onLoadedMetadata={(event) => readRatio("camera", event.currentTarget)}
          />
        </div>
      )}
    </div>
  );
}

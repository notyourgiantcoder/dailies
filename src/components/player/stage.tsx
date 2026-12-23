"use client";

import { useEffect, useRef, useState } from "react";
import { mediaPath } from "@/lib/api";
import type { Edit, Recording } from "@/lib/recording";
import { zoomAt, zoomTransform } from "@/lib/timeline";
import { BOX, GLIDE, layoutBoxes } from "./layout";
import type { Playback } from "./playback";
import { useCameraDrag } from "./use-camera-drag";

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

  const canDrag = Boolean(onMoveCamera) && layout === "both";
  const { isDragging, onPointerDown } = useCameraDrag(
    stageRef,
    edit.camera,
    canDrag ? onMoveCamera : undefined,
  );

  const readRatio = (kind: "screen" | "camera", video: HTMLVideoElement) => {
    if (!video.videoWidth) return;
    setRatios((current) => ({ ...current, [kind]: video.videoWidth / video.videoHeight }));
  };

  const boxes = layoutBoxes(layout, edit, ratios);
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
          onPointerDown={onPointerDown}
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

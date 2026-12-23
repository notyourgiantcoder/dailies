"use client";

import { type PointerEvent, type RefObject, useState } from "react";
import { startDrag } from "@/components/ui/start-drag";
import type { Edit } from "@/lib/recording";
import { clamp } from "@/lib/timeline";
import { cameraLimits } from "./layout";

/** Drags the camera around a stage, stopping at its edges. */
export function useCameraDrag(
  stage: RefObject<HTMLElement | null>,
  camera: Edit["camera"],
  onMove: ((x: number, y: number) => void) | undefined,
) {
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box || !onMove) return;
    const limits = cameraLimits(camera);
    setIsDragging(true);
    startDrag(event, {
      onMove: (dx, dy) =>
        onMove(
          clamp(camera.x + dx / box.width, limits.minX, limits.maxX),
          clamp(camera.y + dy / box.height, limits.minY, limits.maxY),
        ),
      onEnd: () => setIsDragging(false),
    });
  };

  return { isDragging, onPointerDown };
}

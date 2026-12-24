"use client";

import type { PointerEvent } from "react";
import { startDrag } from "@/components/ui/start-drag";
import type { Crop } from "@/lib/edit";
import { clamp } from "@/lib/timeline";
import type { Rect } from "@/render/geometry";

const SMALLEST = 0.08;
const EDGES = [-1, 0, 1];

/** A frame over the whole picture. Drag the middle to move it, or any edge to resize it. */
export function CropOverlay({
  crop,
  view,
  onChange,
}: {
  crop: Crop;
  view: Rect;
  onChange: (crop: Crop) => void;
}) {
  const drag = (event: PointerEvent<HTMLElement>, left: number, top: number) =>
    startDrag(event, {
      onMove: (dx, dy) => {
        const across = dragSide(crop.x, crop.width, left, dx / view.width);
        const down = dragSide(crop.y, crop.height, top, dy / view.height);
        onChange({ x: across.from, width: across.length, y: down.from, height: down.length });
      },
    });

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        style={{ left: view.x, top: view.y, width: view.width, height: view.height }}
        className="absolute"
      >
        <div
          data-testid="crop-frame"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
          }}
          onPointerDown={(event) => drag(event, 0, 0)}
          className="absolute cursor-move touch-none outline-2 outline-white outline-solid shadow-[0_0_0_200rem_rgb(20_22_28/0.55)]"
        >
          {EDGES.flatMap((top) =>
            EDGES.map((left) => {
              if (!left && !top) return null;
              const isCorner = left !== 0 && top !== 0;
              const cursor = isCorner
                ? left === top
                  ? "cursor-nwse-resize"
                  : "cursor-nesw-resize"
                : left
                  ? "cursor-ew-resize"
                  : "cursor-ns-resize";
              return (
                <span
                  key={`${left}${top}`}
                  data-edge={`${left},${top}`}
                  style={{ left: `${(left + 1) * 50}%`, top: `${(top + 1) * 50}%` }}
                  onPointerDown={(event) => drag(event, left, top)}
                  className={`absolute grid size-8 -translate-1/2 touch-none place-items-center ${cursor}`}
                >
                  <span
                    className={`rounded-full bg-white shadow ${isCorner ? "size-3.5" : left ? "h-7 w-1.5" : "h-1.5 w-7"}`}
                  />
                </span>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}

/** `edge` is -1 for the near side, 1 for the far side and 0 to move both. */
function dragSide(from: number, length: number, edge: number, by: number) {
  if (edge === 0) return { from: clamp(from + by, 0, 1 - length), length };
  if (edge > 0) return { from, length: clamp(length + by, SMALLEST, 1 - from) };
  const end = from + length;
  const next = clamp(from + by, 0, end - SMALLEST);
  return { from: next, length: end - next };
}

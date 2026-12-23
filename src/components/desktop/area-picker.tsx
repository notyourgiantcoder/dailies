"use client";

import { type PointerEvent, useEffect, useState } from "react";
import type { AreaCrop, DesktopBridge } from "@/lib/desktop";

type Box = { x: number; y: number; width: number; height: number };

const toBox = (from: { x: number; y: number }, to: { x: number; y: number }): Box => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y),
});

/** Covers one screen. Drag a box, then press Enter or the button. Escape cancels. */
export function AreaPicker({ desktop }: { desktop: DesktopBridge }) {
  const [box, setBox] = useState<Box | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

  const done = (picked: Box | null) => {
    if (!picked || picked.width < 40 || picked.height < 40) return desktop.finishArea(null);
    const crop: AreaCrop = {
      x: picked.x / innerWidth,
      y: picked.y / innerHeight,
      width: picked.width / innerWidth,
      height: picked.height / innerHeight,
    };
    desktop.finishArea(crop);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") desktop.finishArea(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desktop]);

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setAnchor({ x: event.clientX, y: event.clientY });
    setBox({ x: event.clientX, y: event.clientY, width: 0, height: 0 });
  };
  const onMove = (event: PointerEvent) => {
    if (anchor) setBox(toBox(anchor, { x: event.clientX, y: event.clientY }));
  };
  const onUp = () => setAnchor(null);

  const ready = box && box.width >= 40 && box.height >= 40 && !anchor;
  return (
    <div
      className="fixed inset-0 cursor-crosshair select-none"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onKeyDown={(event) => event.key === "Enter" && ready && done(box)}
      tabIndex={-1}
    >
      {box ? (
        <div
          className="absolute rounded-sm outline-2 outline-white outline-dashed"
          style={{
            left: box.x,
            top: box.y,
            width: box.width,
            height: box.height,
            boxShadow: "0 0 0 100vmax rgb(10 8 16 / 0.55)",
          }}
        >
          <span className="hardware absolute -top-9 left-0 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums">
            {Math.round(box.width * devicePixelRatio)} × {Math.round(box.height * devicePixelRatio)}
          </span>
          {ready && (
            <div
              className="hardware absolute right-0 -bottom-14 flex gap-1 rounded-xl p-1"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => desktop.finishArea(null)}
                className="h-9 rounded-lg px-3 text-sm font-medium hover:bg-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => done(box)}
                className="h-9 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent"
              >
                Record this area
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid size-full place-items-center bg-[rgb(10_8_16/0.4)]">
          <p className="hardware rounded-xl px-4 py-2.5 font-medium">
            Drag over the part of the screen to record. Esc cancels.
          </p>
        </div>
      )}
    </div>
  );
}

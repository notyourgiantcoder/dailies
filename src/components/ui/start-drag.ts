"use client";

import type { PointerEvent } from "react";

type DragHandlers = {
  /** Distance from where the drag began, in pixels. */
  onMove: (dx: number, dy: number) => void;
  onEnd?: () => void;
};

/** Follows one pointer until it lifts, even when it leaves the element. */
export function startDrag(event: PointerEvent<HTMLElement>, { onMove, onEnd }: DragHandlers) {
  if (event.button !== 0) return;
  event.stopPropagation();
  const element = event.currentTarget;
  const { clientX, clientY, pointerId } = event;
  element.setPointerCapture(pointerId);

  const move = (next: globalThis.PointerEvent) =>
    onMove(next.clientX - clientX, next.clientY - clientY);
  const end = () => {
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", end);
    element.removeEventListener("pointercancel", end);
    onEnd?.();
  };
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}

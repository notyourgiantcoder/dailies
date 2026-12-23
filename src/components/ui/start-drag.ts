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
  // Selected text nearby would make the browser start its own drag and cancel ours.
  const prevent = (native: Event) => native.preventDefault();
  const end = () => {
    document.removeEventListener("dragstart", prevent);
    document.removeEventListener("selectstart", prevent);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", end);
    element.removeEventListener("pointercancel", end);
    onEnd?.();
  };
  getSelection()?.removeAllRanges();
  document.addEventListener("dragstart", prevent);
  document.addEventListener("selectstart", prevent);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}

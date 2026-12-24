"use client";

import { type CSSProperties, useEffect, useState } from "react";
import type { DesktopBridge, FocusFrame } from "@/lib/desktop";

/**
 * Focus: a see-through window over the whole screen that shows the screen blurred, with a hole
 * where the window in front is, so that one stays sharp and everything else steps back. Clicks
 * go straight through, so picking another window moves the hole to it. Unlike Blimp's other
 * windows it is meant to be in the video.
 */
export function FocusBackdrop({ desktop }: { desktop: DesktopBridge }) {
  const [frame, setFrame] = useState<FocusFrame>({ hole: null });
  useEffect(
    () =>
      desktop.onFocusFrame?.((next) =>
        setFrame((current) => ({ backdrop: next.backdrop ?? current.backdrop, hole: next.hole })),
      ),
    [desktop],
  );
  if (!frame.backdrop) return null;

  const { hole } = frame;
  // Two layers of mask: all of the screen, minus the window in front.
  const mask: CSSProperties = hole
    ? {
        maskImage: "linear-gradient(#000, #000), linear-gradient(#000, #000)",
        maskComposite: "exclude",
        maskRepeat: "no-repeat",
        maskSize: `100% 100%, ${hole.width * 100}% ${hole.height * 100}%`,
        maskPosition: `0 0, ${position(hole.x, hole.width)} ${position(hole.y, hole.height)}`,
      }
    : {};

  return (
    <div
      aria-hidden
      style={mask}
      className="focus-in fixed inset-0 overflow-hidden transition-[mask-position,mask-size] duration-200 ease-out"
    >
      <div
        className="absolute -inset-12 bg-cover bg-center blur-2xl saturate-[1.1]"
        style={{ backgroundImage: `url(${frame.backdrop})` }}
      />
      <div className="absolute inset-0 bg-[rgb(20_22_28/0.18)]" />
    </div>
  );
}

/**
 * CSS places a mask layer by percent of the room left over, not of the screen, so a hole that
 * starts 20% across a screen it fills 60% of sits at 50%.
 */
function position(start: number, size: number) {
  const room = 1 - size;
  return room <= 0 ? "0%" : `${(Math.min(Math.max(start, 0), room) / room) * 100}%`;
}

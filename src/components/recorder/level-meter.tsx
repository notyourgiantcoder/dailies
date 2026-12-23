"use client";

import { useEffect, useRef } from "react";

const BARS = [0.5, 0.8, 1, 0.8, 0.5];

/** Moves with the microphone, so a muted mic is obvious before it's too late. */
export function LevelMeter({ readLevel }: { readLevel: () => number }) {
  const bars = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      const level = readLevel();
      const children = bars.current?.children ?? [];
      BARS.forEach((weight, index) => {
        const bar = children[index] as HTMLElement | undefined;
        if (bar) bar.style.transform = `scaleY(${Math.max(0.16, level * weight)})`;
      });
    }, 60);
    return () => clearInterval(timer);
  }, [readLevel]);

  return (
    <span
      ref={bars}
      role="img"
      aria-label="Microphone level"
      className="flex h-6 items-center gap-0.5 px-1"
    >
      {BARS.map((_, index) => (
        <span
          key={index}
          className="h-full w-1 rounded-full bg-ink transition-transform duration-75"
        />
      ))}
    </span>
  );
}

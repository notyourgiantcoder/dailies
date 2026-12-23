"use client";

import { useEffect, useRef } from "react";

const BARS = [0.5, 0.8, 1, 0.8, 0.5];

/** Moves with the microphone, so a muted mic is obvious before it's too late. */
export function LevelMeter({
  readLevel,
  className = "h-6 px-1",
}: {
  readLevel: () => number;
  /** Sets the height, and the bars' colour through `currentColor`. */
  className?: string;
}) {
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
      className={`flex items-center gap-0.5 ${className}`}
    >
      {BARS.map((_, index) => (
        <span
          key={index}
          className="h-full w-[3px] rounded-full bg-current transition-transform duration-75"
        />
      ))}
    </span>
  );
}

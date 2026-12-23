"use client";

import { type RefObject, useEffect, useState } from "react";
import { clamp } from "@/lib/timeline";

/**
 * Turns scrolling through a tall section into steps. Writes three CSS variables
 * to the section: `--enter` and `--leave` (0 to 1) while it arrives and goes,
 * and `--progress` (0 to 1) while it is pinned.
 */
export function usePinnedScroll(section: RefObject<HTMLElement | null>, steps: number) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const screen = window.innerHeight;
      const { top, height } = element.getBoundingClientRect();
      const progress = clamp(-top / (height - screen), 0, 1);
      element.style.setProperty("--enter", clamp(1 - top / screen, 0, 1).toFixed(4));
      element.style.setProperty("--leave", clamp(1 - (top + height) / screen, 0, 1).toFixed(4));
      element.style.setProperty("--progress", progress.toFixed(4));
      setActive(Math.min(steps - 1, Math.floor(progress * steps)));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [section, steps]);

  const goTo = (step: number) => {
    const element = section.current;
    if (!element) return;
    const { top, height } = element.getBoundingClientRect();
    const distance = height - window.innerHeight;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: window.scrollY + top + ((step + 0.5) / steps) * distance,
      behavior: isStill ? "auto" : "smooth",
    });
  };

  return { active, goTo };
}

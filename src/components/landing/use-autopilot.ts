"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

export type AutopilotStep = {
  /** The `data-demo` name of whatever the pointer visits. */
  target: string;
  run: () => void;
};

const TRAVEL_MS = 750;
const REST_MS = 1050;

/** Works through a list of steps with an on-screen pointer, while in view. */
export function useAutopilot(container: RefObject<HTMLElement | null>, steps: AutopilotStep[]) {
  const [isOn, setIsOn] = useState(true);
  const [isPressing, setIsPressing] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const latestSteps = useRef(steps);
  useEffect(() => {
    latestSteps.current = steps;
  });

  useEffect(() => {
    const box = container.current;
    if (!box || !isOn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let index = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = (ms: number, next: () => void) => {
      timer = setTimeout(next, ms);
    };

    const visit = () => {
      const step = latestSteps.current[index % latestSteps.current.length];
      const target = box.querySelector(`[data-demo="${step.target}"]`);
      index++;
      if (!target) return wait(0, visit);
      const outer = box.getBoundingClientRect();
      const inner = target.getBoundingClientRect();
      setPointer({
        x: inner.left - outer.left + inner.width / 2,
        y: inner.top - outer.top + inner.height / 2,
      });
      wait(TRAVEL_MS, () => {
        setIsPressing(true);
        step.run();
        wait(180, () => {
          setIsPressing(false);
          wait(REST_MS, visit);
        });
      });
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.isIntersecting) wait(REST_MS, visit);
      },
      { threshold: 0.35 },
    );
    observer.observe(box);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      setPointer(null);
      setIsPressing(false);
    };
  }, [container, isOn]);

  return { isOn, setIsOn, pointer, isPressing };
}

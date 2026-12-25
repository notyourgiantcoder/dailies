"use client";

import { useEffect, useRef } from "react";

/** After this long with no news and nobody touching the page, checks slow down. */
const QUIET_AFTER_MS = 2 * 60_000;
const QUIET_EVERY_MS = 10_000;
const SIGNS_OF_LIFE = ["pointermove", "pointerdown", "keydown"] as const;

/**
 * Runs `check` every few seconds while the page can be seen, and at once when it's come back
 * to. It says whether it found anything new. A hidden page asks for nothing.
 */
export function usePolling(check: () => Promise<boolean>, everyMs: number, isOn = true) {
  const latest = useRef(check);
  useEffect(() => {
    latest.current = check;
  });

  useEffect(() => {
    if (!isOn) return;
    let timer = 0;
    let isGone = false;
    let isChecking = false;
    let activeAt = Date.now();

    const plan = (hasFailed = false) => {
      clearTimeout(timer);
      if (isGone || document.visibilityState !== "visible") return;
      const isQuiet = hasFailed || Date.now() - activeAt > QUIET_AFTER_MS;
      timer = window.setTimeout(run, isQuiet ? Math.max(QUIET_EVERY_MS, everyMs) : everyMs);
    };
    const run = async () => {
      if (isChecking) return;
      isChecking = true;
      let hasFailed = false;
      try {
        if (await latest.current()) activeAt = Date.now();
      } catch {
        // Offline for a moment. The page keeps what it has, and asks again shortly.
        hasFailed = true;
      }
      isChecking = false;
      plan(hasFailed);
    };
    const onActive = () => {
      const wasQuiet = Date.now() - activeAt > QUIET_AFTER_MS;
      activeAt = Date.now();
      if (wasQuiet) void run();
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      activeAt = Date.now();
      void run();
    };

    void run();
    document.addEventListener("visibilitychange", onVisibility);
    for (const sign of SIGNS_OF_LIFE) {
      document.addEventListener(sign, onActive, { passive: true });
    }
    return () => {
      isGone = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      for (const sign of SIGNS_OF_LIFE) document.removeEventListener(sign, onActive);
    };
  }, [everyMs, isOn]);
}

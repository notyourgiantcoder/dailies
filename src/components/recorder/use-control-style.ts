"use client";

import { useSyncExternalStore } from "react";
import { STORAGE_NAME } from "@/lib/storage-name";

export type ControlStyle = "notch" | "bar";

const KEY = `${STORAGE_NAME}:controls`;
const listeners = new Set<() => void>();
let chosen: ControlStyle | null = null;

/** A saved choice wins. Otherwise Macs get the notch and everyone else the bar. */
function read(): ControlStyle {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "notch" || saved === "bar") return (chosen = saved);
  } catch {
    // Storage is blocked, so fall through to the default.
  }
  return (chosen = /Mac/.test(navigator.userAgent) ? "notch" : "bar");
}

function choose(style: ControlStyle) {
  chosen = style;
  try {
    localStorage.setItem(KEY, style);
  } catch {
    // It still applies until the page closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useControlStyle() {
  const style = useSyncExternalStore(subscribe, read, (): ControlStyle => "notch");
  return [style, choose] as const;
}

"use client";

import { useSyncExternalStore } from "react";

/**
 * A choice remembered on this device, shared by every window and tab of the site. The fallback
 * is used until something is chosen, and while the page is drawn on the server.
 */
export function savedChoice<T extends string>(
  key: string,
  values: readonly T[],
  fallback: () => T,
  serverValue: T,
) {
  const listeners = new Set<() => void>();
  let chosen: T | null = null;

  function read(): T {
    if (chosen) return chosen;
    try {
      const saved = localStorage.getItem(key);
      if (values.includes(saved as T)) return (chosen = saved as T);
    } catch {
      // Storage is blocked, so fall through to the default.
    }
    return (chosen = fallback());
  }

  function choose(value: T) {
    chosen = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // It still applies until the page closes.
    }
    for (const listener of listeners) listener();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    // Another window of the app (the desktop launcher, say) may change it too.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return;
      chosen = null;
      listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return function useSavedChoice() {
    const value = useSyncExternalStore(subscribe, read, () => serverValue);
    return [value, choose] as const;
  };
}

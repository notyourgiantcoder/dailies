"use client";

import { useSyncExternalStore } from "react";
import { savedChoice } from "@/components/recorder/saved-choice";
import { type CameraEffects, effectsSchema, NO_EFFECTS } from "@/lib/edit";
import { STORAGE_NAME } from "@/lib/storage-name";

/** What every new take starts with, picked in the launcher and kept for next time. */

const ACCESS = ["public", "private"] as const;
export type TakeAccess = (typeof ACCESS)[number];

/** Who can open the link: anyone who has it, or only you and your team. */
export const useTakeAccess = savedChoice<TakeAccess>(
  `${STORAGE_NAME}:access`,
  ACCESS,
  () => "public",
  "public",
);

const EFFECTS_KEY = `${STORAGE_NAME}:effects`;
const listeners = new Set<() => void>();
let chosen: CameraEffects | null = null;

function readEffects(): CameraEffects {
  if (chosen) return chosen;
  try {
    const saved = effectsSchema.safeParse(JSON.parse(localStorage.getItem(EFFECTS_KEY) ?? "null"));
    chosen = saved.success ? saved.data : NO_EFFECTS;
  } catch {
    chosen = NO_EFFECTS;
  }
  return chosen;
}

function chooseEffects(changes: Partial<CameraEffects>) {
  chosen = { ...readEffects(), ...changes };
  try {
    localStorage.setItem(EFFECTS_KEY, JSON.stringify(chosen));
  } catch {
    // It still applies until the window closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Picked in the launcher, and drawn by the camera bubble, which is another window.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== EFFECTS_KEY) return;
    chosen = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTakeEffects() {
  const effects = useSyncExternalStore(subscribe, readEffects, () => NO_EFFECTS);
  return [effects, chooseEffects] as const;
}

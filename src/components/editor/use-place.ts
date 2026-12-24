import { useEffect, useRef } from "react";
import { z } from "zod";
import { STORAGE_NAME } from "@/lib/storage-name";

const KEY = `${STORAGE_NAME}:places`;
const MAX_PLACES = 20;
const SAVE_EVERY_MS = 1000;

const placeSchema = z.object({
  id: z.string(),
  timeMs: z.number().min(0),
  tab: z.string(),
  side: z.enum(["script", "chat", "closed"]).nullable(),
  timelineScale: z.number().min(1),
});
/** Where someone was in the editor: the moment, and what was open around it. */
export type Place = Omit<z.infer<typeof placeSchema>, "id">;

function readPlaces() {
  try {
    return z.array(placeSchema).parse(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

/**
 * Puts the editor back as it was left, even after quitting. Newest first, and only the last few
 * videos, all on this device.
 */
export function usePlace(id: string, place: Place, restore: (place: Place) => void) {
  const latest = useRef({ place, restore });
  useEffect(() => void (latest.current = { place, restore }));

  useEffect(() => {
    let saved = "";
    let isReady = false;
    // After the first paint, because the server can't know any of this.
    const start = requestAnimationFrame(() => {
      const found = readPlaces().find((each) => each.id === id);
      if (found) latest.current.restore(found);
      isReady = true;
    });
    const save = () => {
      const next = JSON.stringify(latest.current.place);
      if (!isReady || next === saved) return;
      saved = next;
      const others = readPlaces().filter((each) => each.id !== id);
      try {
        const places = [{ id, ...latest.current.place }, ...others].slice(0, MAX_PLACES);
        localStorage.setItem(KEY, JSON.stringify(places));
      } catch {
        // Storage is blocked, so it opens at the start next time.
      }
    };
    const timer = setInterval(save, SAVE_EVERY_MS);
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(start);
      clearInterval(timer);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [id]);
}

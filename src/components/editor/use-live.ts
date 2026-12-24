"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Person, Presence } from "@/lib/team";
import type { Editor } from "./use-editor";

const EVERY_MS = 2500;
const SHOW_CHANGE_MS = 3500;

/**
 * Editing a team video together. Every few seconds the editor says it's still here, hears who
 * else is, and takes any newer edit a teammate saved. Off for videos that aren't in a team,
 * where nobody else could be editing.
 */
export function useLive(recordingId: string, editor: Editor, isShared: boolean) {
  const [people, setPeople] = useState<Presence[]>([]);
  const [changedBy, setChangedBy] = useState<Person | null>(null);
  const { takeRemote, readVersion } = editor;
  const latest = useRef({ takeRemote, readVersion });
  useEffect(() => {
    latest.current = { takeRemote, readVersion };
  });

  useEffect(() => {
    if (!isShared) return;
    let timer = 0;
    let isGone = false;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const live = await api.checkIn(recordingId, latest.current.readVersion());
          if (isGone) return;
          setPeople(live.people);
          if (live.change && latest.current.takeRemote(live.change.edit, live.editVersion)) {
            setChangedBy(live.change.by ?? { userId: "", name: "A teammate", imageUrl: null });
          }
        } catch {
          // Offline for a moment, or the video left the team. The next try says which.
        }
      }
      if (!isGone) timer = window.setTimeout(tick, EVERY_MS);
    };
    void tick();
    const leave = () => api.checkOut(recordingId);
    window.addEventListener("pagehide", leave);
    return () => {
      isGone = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [recordingId, isShared]);

  useEffect(() => {
    if (!changedBy) return;
    const timer = setTimeout(() => setChangedBy(null), SHOW_CHANGE_MS);
    return () => clearTimeout(timer);
  }, [changedBy]);

  return { people, changedBy };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Edit } from "@/lib/edit";

const SAVE_DELAY_MS = 600;
/** Changes this close together, like dragging a slider or typing, undo as one. */
const SAME_STEP_MS = 500;
const MAX_STEPS = 100;

export type SaveStatus = "saved" | "saving" | "failed";
type History = { past: Edit[]; present: Edit; future: Edit[] };

/** Holds the edit being worked on, with undo, and saves it shortly after each change. */
export function useEditor(recordingId: string, initial: Edit) {
  const [history, setHistory] = useState<History>({ past: [], present: initial, future: [] });
  const [status, setStatus] = useState<SaveStatus>("saved");
  const savedEdit = useRef(initial);
  const lastChangeAt = useRef(-Infinity);
  const edit = history.present;

  const change = useCallback((next: (current: Edit) => Edit) => {
    const now = performance.now();
    const isSameStep = now - lastChangeAt.current < SAME_STEP_MS;
    lastChangeAt.current = now;
    setHistory(({ past, present }) => ({
      past: isSameStep && past.length > 0 ? past : [...past, present].slice(-MAX_STEPS),
      present: next(present),
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    lastChangeAt.current = -Infinity;
    setHistory(({ past, present, future }) =>
      past.length === 0
        ? { past, present, future }
        : { past: past.slice(0, -1), present: past.at(-1)!, future: [present, ...future] },
    );
  }, []);

  // A new press or key is a new action, however quickly it follows the last one.
  useEffect(() => {
    const startStep = (event: Event) => {
      const isTyping =
        event.type === "keydown" && (event.target as Element).matches("input, textarea");
      if (!isTyping) lastChangeAt.current = -Infinity;
    };
    window.addEventListener("pointerdown", startStep, true);
    window.addEventListener("keydown", startStep, true);
    return () => {
      window.removeEventListener("pointerdown", startStep, true);
      window.removeEventListener("keydown", startStep, true);
    };
  }, []);

  const redo = useCallback(() => {
    lastChangeAt.current = -Infinity;
    setHistory(({ past, present, future }) =>
      future.length === 0
        ? { past, present, future }
        : { past: [...past, present], present: future[0], future: future.slice(1) },
    );
  }, []);

  useEffect(() => {
    if (edit === savedEdit.current) return;
    const timer = setTimeout(async () => {
      setStatus("saving");
      try {
        await api.updateRecording(recordingId, { edit });
        savedEdit.current = edit;
        setStatus("saved");
      } catch {
        setStatus("failed");
      }
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [edit, recordingId]);

  return {
    edit,
    change,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    status,
  };
}

export type Editor = ReturnType<typeof useEditor>;
export type ChangeEdit = Editor["change"];

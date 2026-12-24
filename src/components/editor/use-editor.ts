"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { refollow } from "@/lib/auto-zoom";
import type { Edit } from "@/lib/edit";
import type { CursorTrack } from "@/lib/recording";

const SAVE_DELAY_MS = 600;
/** Changes this close together, like dragging a slider or typing, undo as one. */
const SAME_STEP_MS = 500;
const MAX_STEPS = 100;

export type SaveStatus = "saved" | "saving" | "failed";
type History = { past: Edit[]; present: Edit; future: Edit[] };

/**
 * Holds the edit being worked on, with undo, and saves it shortly after each change.
 * `initialVersion` is the saved edit's version, for telling teammates' changes from our own.
 * `cursor` keeps zooms that follow the pointer on it as they're moved about.
 */
export function useEditor(
  recordingId: string,
  initial: Edit,
  initialVersion = 0,
  cursor?: CursorTrack,
) {
  const [history, setHistory] = useState<History>({ past: [], present: initial, future: [] });
  const [status, setStatus] = useState<SaveStatus>("saved");
  const savedEdit = useRef(initial);
  const knownVersion = useRef(initialVersion);
  const shown = useRef(initial);
  const lastChangeAt = useRef(-Infinity);
  const edit = history.present;
  useEffect(() => {
    shown.current = edit;
  }, [edit]);

  const change = useCallback(
    (next: (current: Edit) => Edit) => {
      const now = performance.now();
      const isSameStep = now - lastChangeAt.current < SAME_STEP_MS;
      lastChangeAt.current = now;
      setHistory(({ past, present }) => ({
        past: isSameStep && past.length > 0 ? past : [...past, present].slice(-MAX_STEPS),
        present: refollow(present, next(present), cursor),
        future: [],
      }));
    },
    [cursor],
  );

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
        const { editVersion } = await api.updateRecording(recordingId, { edit });
        knownVersion.current = Math.max(knownVersion.current, editVersion);
        savedEdit.current = edit;
        setStatus("saved");
      } catch {
        setStatus("failed");
      }
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [edit, recordingId]);

  /**
   * Takes a teammate's newer edit. While we have changes of our own still to save, ours win:
   * they save next and become the newest. Returns whether it was taken.
   */
  const takeRemote = useCallback((remote: Edit, version: number) => {
    if (version <= knownVersion.current) return false;
    knownVersion.current = version;
    if (shown.current !== savedEdit.current) return false;
    savedEdit.current = remote;
    setHistory((current) => ({
      past: [...current.past, current.present].slice(-MAX_STEPS),
      present: remote,
      future: [],
    }));
    return true;
  }, []);
  const readVersion = useCallback(() => knownVersion.current, []);

  return {
    edit,
    change,
    undo,
    redo,
    takeRemote,
    readVersion,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    status,
  };
}

export type Editor = ReturnType<typeof useEditor>;
export type ChangeEdit = Editor["change"];

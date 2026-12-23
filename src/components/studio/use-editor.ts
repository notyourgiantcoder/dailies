"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Edit } from "@/lib/recording";

const SAVE_DELAY_MS = 600;

export type SaveStatus = "saved" | "saving" | "failed";

/** Holds the edit being worked on and saves it shortly after each change. */
export function useEditor(recordingId: string, initial: Edit) {
  const [edit, setEdit] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const savedEdit = useRef(initial);

  const change = useCallback((next: (current: Edit) => Edit) => {
    setStatus("saving");
    setEdit(next);
  }, []);

  useEffect(() => {
    if (edit === savedEdit.current) return;
    const timer = setTimeout(async () => {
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

  return { edit, change, status };
}

export type ChangeEdit = ReturnType<typeof useEditor>["change"];

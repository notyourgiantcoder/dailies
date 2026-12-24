"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { BackdropId } from "@/lib/backdrops";
import {
  type Capture,
  CaptureError,
  type CaptureOptions,
  openCapture,
  type ScreenOptions,
} from "./capture";
import { type Quality, RecordingSession } from "./recording-session";
import { rescueSession } from "./rescue";

const COUNTDOWN_SECONDS = 3;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type RecorderState =
  | { phase: "idle"; error?: string }
  | { phase: "preparing" }
  | { phase: "countdown"; secondsLeft: number }
  | { phase: "recording" }
  | { phase: "paused" }
  | { phase: "saving" }
  | { phase: "failed" };

/**
 * Connects a RecordingSession to React. Only this hook decides what comes next. The web recorder
 * leaves the page once a take is saved; `staysAfterSave` is for the desktop app, which doesn't,
 * and goes back to the start ready for the next take.
 */
export function useRecorder(
  onSaved: (recordingId: string) => void,
  {
    staysAfterSave = false,
    writesNotes = false,
  }: {
    staysAfterSave?: boolean;
    /** True when the site has AI switched on, so the speech is sent for notes after saving. */
    writesNotes?: boolean;
  } = {},
) {
  const [state, setState] = useState<RecorderState>({ phase: "idle" });
  const [capture, setCapture] = useState<Capture | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const session = useRef<RecordingSession | null>(null);
  const isStarting = useRef(false);
  const stopping = useRef(false);

  const closeCapture = useCallback(() => {
    setCapture((current) => {
      current?.stop();
      return null;
    });
  }, []);

  const readyForNext = useCallback(() => {
    session.current = null;
    setRecordingId(null);
    setElapsedMs(0);
    setState({ phase: "idle" });
  }, []);

  const discard = useCallback(async () => {
    const active = session.current;
    if (!active || stopping.current) return;
    stopping.current = true;
    setState({ phase: "preparing" });
    await active.discard().catch(() => undefined);
    closeCapture();
    setState({ phase: "idle" });
  }, [closeCapture]);

  const stop = useCallback(async () => {
    const active = session.current;
    if (!active || stopping.current) return;
    // Sharing ended during the countdown, so there is nothing to keep.
    if (!active.hasStarted) return discard();

    stopping.current = true;
    setState({ phase: "saving" });
    await active.stop();
    closeCapture();
    try {
      await active.save();
      const speech = writesNotes ? active.speechFile : null;
      // Notes are a bonus: a site without AI, or a failure here, never holds up the video.
      if (speech) void api.startNotes(active.id, speech).catch(() => undefined);
      onSaved(active.id);
      if (staysAfterSave) readyForNext();
    } catch {
      setState({ phase: "failed" });
    }
  }, [closeCapture, discard, onSaved, staysAfterSave, writesNotes, readyForNext]);

  const start = useCallback(
    /** Opens the picker before its first pause, so it must be called straight from a click. */
    async (
      options: CaptureOptions,
      backdrop: BackdropId,
      { screenOptions, quality }: { screenOptions?: ScreenOptions; quality?: Quality } = {},
    ) => {
      // One take at a time: a second press while one is starting is ignored.
      if (isStarting.current) return;
      isStarting.current = true;
      setState({ phase: "preparing" });
      setElapsedMs(0);
      stopping.current = false;
      try {
        const opened = await openCapture(options, screenOptions);
        setCapture(opened);
        const created = await RecordingSession.create(opened, backdrop, quality);
        session.current = created;
        setRecordingId(created.id);

        // Covers the browser's own "Stop sharing" button and an unplugged camera.
        for (const stream of Object.values(opened.streams)) {
          stream.getVideoTracks()[0].addEventListener("ended", () => void stop());
        }
        for (let secondsLeft = COUNTDOWN_SECONDS; secondsLeft > 0; secondsLeft--) {
          setState({ phase: "countdown", secondsLeft });
          await wait(1000);
          if (stopping.current) return;
        }
        await created.start(() => void stop());
        setState({ phase: "recording" });
      } catch (error) {
        closeCapture();
        const cancelled = error instanceof CaptureError && error.cancelled;
        const message = error instanceof Error ? error.message : "Recording couldn't start.";
        setState({ phase: "idle", error: cancelled ? undefined : message });
      } finally {
        isStarting.current = false;
      }
    },
    [closeCapture, stop],
  );

  const pause = useCallback(() => {
    session.current?.pause();
    setState({ phase: "paused" });
  }, []);

  const resume = useCallback(() => {
    session.current?.resume();
    setState({ phase: "recording" });
  }, []);

  const retrySave = useCallback(async () => {
    const active = session.current;
    if (!active) return;
    setState({ phase: "saving" });
    try {
      await rescueSession(active.backup);
      onSaved(active.id);
      if (staysAfterSave) readyForNext();
    } catch {
      setState({ phase: "failed" });
    }
  }, [onSaved, staysAfterSave, readyForNext]);

  const isRecording = state.phase === "recording";
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => setElapsedMs(session.current?.elapsedMs ?? 0), 200);
    return () => clearInterval(timer);
  }, [isRecording]);

  const hasUnsavedWork = state.phase !== "idle" && state.phase !== "preparing";
  useEffect(() => {
    if (!hasUnsavedWork) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedWork]);

  /** The take's own clock, which stops while paused. Exact, unlike `elapsedMs`. */
  const readElapsedMs = useCallback(() => session.current?.elapsedMs ?? 0, []);

  return {
    state,
    capture,
    elapsedMs,
    readElapsedMs,
    recordingId,
    start,
    stop,
    pause,
    resume,
    discard,
    retrySave,
  };
}

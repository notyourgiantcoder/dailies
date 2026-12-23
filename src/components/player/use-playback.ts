"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Edit, Recording } from "@/lib/recording";
import { playableRange, type Range } from "@/lib/timeline";
import { Playback } from "./playback";

export function usePlayback(recording: Recording, trim: Edit["trim"]) {
  const { startMs, endMs } = playableRange(trim, recording.durationMs);
  const [playback] = useState(() => new Playback({ startMs, endMs }, recording.cameraOffsetMs));
  useEffect(() => playback.setRange({ startMs, endMs }), [playback, startMs, endMs]);
  const range: Range = { startMs, endMs };
  return { playback, range };
}

export function usePlaybackState(playback: Playback) {
  return useSyncExternalStore(playback.subscribe, playback.getState, playback.getState);
}

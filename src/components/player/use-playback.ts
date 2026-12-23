"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Edit } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { clipsOf } from "@/lib/timeline";
import { Playback } from "./playback";

export function usePlayback(recording: Recording, { clips: saved, sound }: Edit) {
  const clips = useMemo(() => clipsOf(saved, recording.durationMs), [saved, recording.durationMs]);
  const [playback] = useState(() => new Playback(clips, recording.cameraOffsetMs));
  useEffect(() => playback.setClips(clips), [playback, clips]);
  useEffect(() => playback.setSound(sound), [playback, sound]);
  return { playback, clips };
}

export function usePlaybackState(playback: Playback) {
  return useSyncExternalStore(playback.subscribe, playback.getState, playback.getState);
}

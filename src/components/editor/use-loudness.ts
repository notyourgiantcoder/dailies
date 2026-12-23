"use client";

import { useEffect, useState } from "react";
import { mediaPath } from "@/lib/api";
import type { Recording } from "@/lib/recording";
import type { Loudness } from "@/lib/silence";

const STEP_MS = 20;
const SAMPLE_RATE = 8000;

export type LoudnessState =
  { status: "idle" | "working" | "failed" | "silent" } | { status: "ready"; loudness: Loudness };

/** Read once per video and page: the file can be large. */
const cache = new Map<string, Promise<Loudness | null>>();

/**
 * How loud the recording is through time, read from the original file in the browser. Starts
 * only once `isWanted`, because it downloads the whole video.
 */
export function useLoudness(recording: Recording, isWanted: boolean): LoudnessState {
  const [state, setState] = useState<LoudnessState>({ status: "idle" });
  // Sound is kept with the screen, or with the camera when there is no screen.
  const kind = recording.tracks.screen ? "screen" : recording.tracks.camera ? "camera" : null;

  useEffect(() => {
    if (!isWanted || !kind) return;
    let isCurrent = true;
    const key = `${recording.id}:${kind}`;
    if (!cache.has(key)) cache.set(key, readLoudness(mediaPath(recording.id, kind)));
    const pending = cache.get(key)!;
    void Promise.resolve().then(() => isCurrent && setState({ status: "working" }));
    pending
      .then((loudness) => {
        if (!isCurrent) return;
        setState(loudness ? { status: "ready", loudness } : { status: "silent" });
      })
      .catch(() => {
        cache.delete(key);
        if (isCurrent) setState({ status: "failed" });
      });
    return () => {
      isCurrent = false;
    };
  }, [recording.id, kind, isWanted]);

  return state;
}

async function readLoudness(url: string): Promise<Loudness | null> {
  const response = await fetch(`${url}?direct`);
  if (!response.ok) throw new Error(`Couldn't read the sound (${response.status})`);
  const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  let audio: AudioBuffer;
  try {
    audio = await decoder.decodeAudioData(await response.arrayBuffer());
  } catch {
    // A video with no sound track can't be decoded at all.
    return null;
  }
  const perStep = Math.max(1, Math.round((audio.sampleRate * STEP_MS) / 1000));
  const channels = Array.from({ length: audio.numberOfChannels }, (_, index) =>
    audio.getChannelData(index),
  );
  const levels = new Float32Array(Math.ceil(audio.length / perStep));
  for (let step = 0; step < levels.length; step++) {
    let sum = 0;
    let count = 0;
    const end = Math.min(audio.length, (step + 1) * perStep);
    for (let index = step * perStep; index < end; index++) {
      for (const channel of channels) {
        sum += channel[index] * channel[index];
        count++;
      }
    }
    levels[step] = Math.sqrt(sum / Math.max(1, count));
  }
  return { levels, stepMs: STEP_MS };
}

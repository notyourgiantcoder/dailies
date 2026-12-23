"use client";

import { savedChoice } from "./saved-choice";

/**
 * Instant: share straight away. Stopping copies the link and nothing else opens.
 * Studio: polish first. Recorded at a higher quality, and Studio opens when you stop.
 */
export type RecordingMode = "instant" | "studio";

export const useRecordingMode = savedChoice<RecordingMode>(
  "dailies:mode",
  ["instant", "studio"],
  () => "studio",
  "studio",
);

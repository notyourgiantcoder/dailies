"use client";

import { STORAGE_NAME } from "@/lib/storage-name";
import { savedChoice } from "./saved-choice";

/**
 * Instant: share straight away. Stopping copies the link and nothing else opens.
 * Studio: polish first. Recorded at a higher quality, and Studio opens when you stop.
 * Screenshot: a still instead of a video, opened in the screenshot editor to mark up.
 */
export type RecordingMode = "instant" | "studio" | "screenshot";

export const useRecordingMode = savedChoice<RecordingMode>(
  `${STORAGE_NAME}:mode`,
  ["instant", "studio", "screenshot"],
  () => "studio",
  "studio",
);

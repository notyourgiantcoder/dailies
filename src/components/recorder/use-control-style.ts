"use client";

import { STORAGE_NAME } from "@/lib/storage-name";
import { savedChoice } from "./saved-choice";

/**
 * How the desktop app's recording controls look: a tab on the side of the screen, a notch at
 * the top, or a bar at the bottom. The browser recorder always uses the bar.
 */
export type ControlStyle = "edge" | "notch" | "bar";

/**
 * Chosen in Settings, and the edge tab until then. The key is new: the old launcher picker set
 * notch or bar for everyone, and the edge tab is meant to be what people start with.
 */
export const useControlStyle = savedChoice<ControlStyle>(
  `${STORAGE_NAME}:controls-style`,
  ["edge", "notch", "bar"],
  () => "edge",
  "edge",
);

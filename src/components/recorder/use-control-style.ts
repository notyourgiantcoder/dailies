"use client";

import { STORAGE_NAME } from "@/lib/storage-name";
import { savedChoice } from "./saved-choice";

export type ControlStyle = "notch" | "bar";

/** A saved choice wins. Otherwise Macs get the notch and everyone else the bar. */
export const useControlStyle = savedChoice<ControlStyle>(
  `${STORAGE_NAME}:controls`,
  ["notch", "bar"],
  () => (/Mac/.test(navigator.userAgent) ? "notch" : "bar"),
  "notch",
);

"use client";

import { useSyncExternalStore } from "react";
import type { RecorderState } from "@/recorder/use-recorder";

/** Types for `window.dailiesDesktop`, which only the desktop app's preload script adds. */

export type DesktopSource = {
  id: string;
  name: string;
  kind: "screen" | "window";
  thumbnail: string | null;
  icon: string | null;
};

/** What the floating controls need to know, sent from the launcher, which does the recording. */
export type DesktopState = {
  phase: RecorderState["phase"];
  secondsLeft: number;
  elapsedMs: number;
  recordingId: string | null;
  hasSound: boolean;
  level: number;
};

export type DesktopCommand =
  "pause" | "resume" | "stop" | "discard" | "retry" | "restart" | "style:notch" | "style:bar";

export type AreaCrop = { x: number; y: number; width: number; height: number };

export type DesktopBridge = {
  platform: string;
  listSources(): Promise<DesktopSource[]>;
  prepare(choice: {
    sourceId: string | null;
    systemAudio: boolean;
    controlStyle: "notch" | "bar";
  }): Promise<void>;
  pickArea(): Promise<{ sourceId: string; crop: AreaCrop } | null>;
  finishArea(crop: AreaCrop | null): void;
  /**
   * Takes a screenshot with Blimp's own windows out of the way, as a PNG. Missing from copies of
   * the app older than 0.1.2.
   */
  capture?(choice: { sourceId: string | null; crop: AreaCrop | null }): Promise<Uint8Array | null>;
  /** Where the pointer is on the recorded display, 0 to 1 across. Null for a window. */
  cursor?(): Promise<{ x: number; y: number } | null>;
  setCamera(deviceId: string | null): void;
  setCameraSize(size: "small" | "medium" | "large"): void;
  sendState(state: DesktopState): void;
  onState(callback: (state: DesktopState) => void): () => void;
  sendCommand(command: DesktopCommand): void;
  onCommand(callback: (command: DesktopCommand) => void): () => void;
  setInteractive(interactive: boolean): void;
  copyText(text: string): void;
  /** Shows the "link copied" card after an instant recording. */
  showShared(recordingId: string): void;
  open(pathname: string): void;
  /** Opens a page of this site in the normal browser, for signing in. */
  openInBrowser(url: string): void;
  hide(): void;
  quit(): void;
};

declare global {
  interface Window {
    dailiesDesktop?: DesktopBridge;
  }
}

const neverChanges = () => () => {};

/** The desktop app's bridge, or null in a normal browser. */
export function useDesktop() {
  return useSyncExternalStore(
    neverChanges,
    () => window.dailiesDesktop ?? null,
    () => null,
  );
}

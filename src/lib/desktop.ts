"use client";

import { useSyncExternalStore } from "react";
import type { ControlStyle } from "@/components/recorder/use-control-style";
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

/** Where the edge tab sits, and whether Focus can be, or is, on. From the app, for the tab. */
export type EdgeState = {
  side: "left" | "right";
  /** True while a screen is recorded and more than one window is on it. */
  canFocus: boolean;
  isFocused: boolean;
};

/** What the Focus window draws: the screen as it was, blurred, around the window in front. */
export type FocusFrame = {
  /** A small picture of the screen, taken just before Focus came on. */
  backdrop?: string;
  /** The window in front, from 0 to 1 across the screen. Null when nothing is in front. */
  hole: { x: number; y: number; width: number; height: number } | null;
};

/** Which Blimp this is, and what went wrong lately, with anything private left out. */
export type DesktopReport = { version: string; system: string; logs: string[] };

export type AreaCrop = { x: number; y: number; width: number; height: number };

export type DesktopBridge = {
  platform: string;
  listSources(): Promise<DesktopSource[]>;
  prepare(choice: {
    sourceId: string | null;
    systemAudio: boolean;
    controlStyle: ControlStyle;
  }): Promise<void>;
  pickArea(): Promise<{ sourceId: string; crop: AreaCrop } | null>;
  finishArea(crop: AreaCrop | null): void;
  /**
   * Takes a screenshot with Blimp's own windows out of the way, as a PNG. Missing from copies of
   * the app older than 0.1.2.
   */
  capture?(choice: { sourceId: string | null; crop: AreaCrop | null }): Promise<Uint8Array | null>;
  /** Where the pointer is on the recorded display or window, 0 to 1 across. Null if unknown. */
  cursor?(): Promise<{ x: number; y: number } | null>;
  setCamera(deviceId: string | null): void;
  setCameraSize(size: "small" | "medium" | "large"): void;
  sendState(state: DesktopState): void;
  onState(callback: (state: DesktopState) => void): () => void;
  sendCommand(command: DesktopCommand): void;
  onCommand(callback: (command: DesktopCommand) => void): () => void;
  setInteractive(interactive: boolean): void;
  /**
   * Moves the edge tab while it's dragged: the pointer's place on the screen. The app snaps it
   * to the nearer side. This and the rest of the edge tab and Focus are missing before 0.1.3.
   */
  /** Moves the edge tab while it is dragged; `done` when it is let go, to glide to a side. */
  moveControls?(point: { x: number; y: number; done?: boolean }): void;
  onEdge?(callback: (state: EdgeState) => void): () => void;
  /** Turns Focus on or off. */
  setFocus?(on: boolean): void;
  onFocusFrame?(callback: (frame: FocusFrame) => void): () => void;
  /** Opens or closes the teleprompter. This, `onNotes` and `report` are missing before 0.1.9. */
  toggleNotes?(): void;
  sizeNotes?(size: { width: number; height: number }): void;
  /** Whether the teleprompter is open. */
  onNotes?(callback: (isOpen: boolean) => void): () => void;
  report?(): Promise<DesktopReport>;
  copyText(text: string): void;
  /** Shows the "link copied" card after an instant recording. */
  showShared(recordingId: string): void;
  open(pathname: string): void;
  /** Opens the recorder. Missing from copies of the app older than 0.1.3. */
  record?(): void;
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

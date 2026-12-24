"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarControls,
  type ControlsProps,
  EdgeControls,
  NotchControls,
} from "@/components/recorder/recording-controls";
import type { ControlStyle } from "@/components/recorder/use-control-style";
import type { DesktopBridge, DesktopState, EdgeState } from "@/lib/desktop";
import type { RecorderState } from "@/recorder/use-recorder";

function toRecorderState(state: DesktopState): Exclude<RecorderState, { phase: "idle" }> | null {
  if (state.phase === "idle") return null;
  if (state.phase === "countdown") return { phase: "countdown", secondsLeft: state.secondsLeft };
  return { phase: state.phase };
}

/**
 * The edge tab, the notch or the bar, alone in a see-through window that floats above every app and is left
 * out of the video. The launcher does the recording; this only shows it and passes on presses.
 */
export function FloatingControls({
  desktop,
  style,
}: {
  desktop: DesktopBridge;
  style: ControlStyle;
}) {
  const [state, setState] = useState<DesktopState | null>(null);
  const level = useRef(0);
  useEffect(
    () =>
      desktop.onState((next) => {
        level.current = next.level;
        setState(next);
      }),
    [desktop],
  );
  const readLevel = useCallback(() => level.current, []);
  const [edge, setEdge] = useState<EdgeState>({ side: "right", canFocus: false, isFocused: false });
  useEffect(() => desktop.onEdge?.(setEdge), [desktop]);

  // Clicks go through to the app underneath, except on the controls themselves.
  useEffect(() => {
    let interactive = false;
    const update = (next: boolean) => {
      if (next === interactive) return;
      interactive = next;
      desktop.setInteractive(next);
    };
    const onMove = (event: PointerEvent) => {
      const target = event.target as Element | null;
      update(Boolean(target && target !== document.body && target !== document.documentElement));
    };
    const onLeave = () => update(false);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [desktop]);

  const recorderState = state && toRecorderState(state);
  if (!state || !recorderState) return null;

  const send = desktop.sendCommand;
  const props: ControlsProps = {
    state: recorderState,
    elapsedMs: state.elapsedMs,
    recordingId: state.recordingId,
    camera: undefined,
    readLevel: state.hasSound ? readLevel : null,
    onPause: () => send("pause"),
    onResume: () => send("resume"),
    onStop: () => send("stop"),
    onDiscard: () => send("discard"),
    onRetry: () => send("retry"),
    onRestart: () => send("restart"),
    // The style is chosen in Settings, so the controls don't offer to switch.
  };
  if (style === "edge") {
    const { setFocus, moveControls } = desktop;
    return (
      <EdgeControls
        {...props}
        side={edge.side}
        onDrag={moveControls}
        focus={
          setFocus && (edge.canFocus || edge.isFocused)
            ? {
                isOn: edge.isFocused,
                onToggle: () => setFocus(!edge.isFocused),
                // The app listens for it anywhere on Windows while a screen is recorded.
                shortcut: desktop.platform === "win32" ? "Win + Shift + click" : undefined,
              }
            : undefined
        }
      />
    );
  }
  return style === "notch" ? <NotchControls {...props} /> : <BarControls {...props} />;
}

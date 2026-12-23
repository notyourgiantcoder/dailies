"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ControlStyle } from "./use-control-style";

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(options: { width: number; height: number }): Promise<Window>;
    };
  }
}

const SIZES: Record<ControlStyle, { width: number; height: number }> = {
  notch: { width: 340, height: 64 },
  bar: { width: 280, height: 340 },
};

/** A small always-on-top window (Chrome and Edge) that React can render into. */
export function useFloatingWindow() {
  const [floating, setFloating] = useState<Window | null>(null);

  const open = useCallback(async (style: ControlStyle) => {
    const opened = await window.documentPictureInPicture
      ?.requestWindow(SIZES[style])
      .catch(() => null);
    if (!opened) return;
    for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) {
      opened.document.head.append(node.cloneNode(true));
    }
    opened.addEventListener("pagehide", () => setFloating(null));
    setFloating(opened);
  }, []);

  useEffect(() => () => floating?.close(), [floating]);
  return { floating, open };
}

export function FloatingWindow({ target, children }: { target: Window; children: ReactNode }) {
  return createPortal(children, target.document.body);
}

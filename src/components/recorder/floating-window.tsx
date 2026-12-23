"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { type BackdropId, backdropProps } from "@/lib/backdrops";

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(options: { width: number; height: number }): Promise<Window>;
    };
  }
}

/** A small always-on-top window (Chrome and Edge) that React can render into. */
export function useFloatingWindow() {
  const [floating, setFloating] = useState<Window | null>(null);

  const open = useCallback(async () => {
    const opened = await window.documentPictureInPicture
      ?.requestWindow({ width: 280, height: 340 })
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

export function FloatingWindow({
  target,
  backdrop,
  children,
}: {
  target: Window;
  backdrop: BackdropId;
  children: ReactNode;
}) {
  return createPortal(
    <div
      {...backdropProps(backdrop)}
      className="set flex h-dvh flex-col items-center justify-between p-4"
    >
      {children}
    </div>,
    target.document.body,
  );
}

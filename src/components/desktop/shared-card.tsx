"use client";

import { Check, ExternalLink, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { DesktopBridge } from "@/lib/desktop";
import { sharePath } from "@/lib/api";
import { useTakeAccess } from "./take-choices";

const SHOW_FOR_MS = 8000;

/**
 * Instant mode's finish line, in place of the controls: the link is on the clipboard. It goes
 * away by itself unless the pointer is over it, and never takes focus from what you were doing.
 */
export function SharedCard({
  desktop,
  recordingId,
}: {
  desktop: DesktopBridge;
  recordingId: string;
}) {
  const isHovered = useRef(false);
  const [access] = useTakeAccess();
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (!isHovered.current && Date.now() - started > SHOW_FOR_MS) desktop.hide();
    }, 250);
    return () => clearInterval(timer);
  }, [desktop]);

  const open = (pathname: string) => {
    desktop.open(pathname);
    desktop.hide();
  };

  return (
    <div className="grid h-dvh place-items-center overflow-hidden p-2 select-none">
      <div
        role="status"
        onPointerEnter={() => (isHovered.current = true)}
        onPointerLeave={() => (isHovered.current = false)}
        className="rec-bar flex w-full min-w-0 items-center gap-3 rounded-2xl py-2.5 pr-2 pl-3 text-white"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#30d158] text-[#0d2a15] [&_svg]:size-4">
          <Check strokeWidth={3} />
        </span>
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block font-semibold">Link copied</span>
          <span className="block truncate text-sm text-white/60">
            {access === "private"
              ? "Only you and your team can open it."
              : "Paste it anywhere to share."}
          </span>
        </p>
        <button
          type="button"
          onClick={() => open(sharePath(recordingId))}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium hover:bg-white/12 [&_svg]:size-4"
        >
          <ExternalLink /> Open
        </button>
        <button
          type="button"
          onClick={() => open(`${sharePath(recordingId)}?studio`)}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium hover:bg-white/12 [&_svg]:size-4"
        >
          <SlidersHorizontal /> Edit
        </button>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => desktop.hide()}
          className="grid size-9 place-items-center rounded-lg hover:bg-white/12 [&_svg]:size-4"
        >
          <X />
        </button>
      </div>
    </div>
  );
}

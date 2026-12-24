"use client";

import { Download, Lock, X } from "lucide-react";
import Link from "next/link";

/** The things only the desktop app can do, and why, in the words shown to people. */
export const DESKTOP_ONLY = {
  screenshot: {
    name: "Screenshots",
    why: "The app snaps any window or area in one click, then opens the markup editor.",
  },
  area: {
    name: "Area recording",
    why: "Draw a box anywhere on your screen and record just that part.",
  },
  autoZoom: {
    name: "Zoom that follows your cursor",
    why: "The app notes where your cursor goes while you record, so Studio can zoom in and follow it by itself.",
  },
  floating: {
    name: "Floating bubble and notch",
    why: "Your camera floats above every app, and the controls tuck into a notch at the top of the screen.",
  },
} as const;
export type DesktopFeature = keyof typeof DESKTOP_ONLY;

/** A small lock beside something you can see but can't use in a browser. */
export function LockBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-accent/12 px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wide text-accent-strong uppercase ${className}`}
    >
      <Lock className="size-2.5" strokeWidth={3} />
      App
    </span>
  );
}

/** Says what a locked feature does, and that downloading the app unlocks it. */
export function DesktopCallout({
  feature,
  onClose,
}: {
  feature: DesktopFeature;
  onClose?: () => void;
}) {
  const { name, why } = DESKTOP_ONLY[feature];
  return (
    <div
      role="status"
      className="focus-in relative rounded-2xl bg-[linear-gradient(135deg,#2a2c33,#3a7a05)] p-4 pr-10 text-white shadow-[0_14px_40px_-14px_rgb(20_22_28/0.7)]"
    >
      <p className="flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-wider text-white/70 uppercase">
        <Lock className="size-3" strokeWidth={2.6} /> Desktop app only
      </p>
      <p className="mt-1.5 font-semibold">{name}</p>
      <p className="mt-1 text-sm leading-snug text-white/80">{why}</p>
      <Link
        href="/#desktop"
        className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#2a2c33] transition-transform hover:scale-[1.03] active:scale-95"
      >
        <Download className="size-4" /> Download Blimp
      </Link>
      {onClose && (
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full text-white/70 hover:bg-white/15 hover:text-white"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

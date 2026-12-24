"use client";

import { Apple, Terminal } from "lucide-react";
import { useSyncExternalStore } from "react";
import { DOWNLOADS } from "@/lib/project";

/** Windows' four panes. */
export function WindowsLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M0 2.3 6.5 1.4v6.1H0zM7.3 1.3 16 0v7.5H7.3zM0 8.3h6.5v6.3L0 13.7zM7.3 8.3H16V16l-8.7-1.2z" />
    </svg>
  );
}

export type Platform = "windows" | "mac" | "linux";

/** Macs get the Apple silicon build: nearly every Mac sold since 2020 has that chip. */
export const PLATFORMS: Record<
  Platform,
  { name: string; href: string; Icon: (props: { className?: string }) => React.ReactNode }
> = {
  windows: { name: "Windows", href: DOWNLOADS.windows, Icon: WindowsLogo },
  mac: { name: "macOS", href: DOWNLOADS.macArm, Icon: Apple },
  linux: { name: "Linux", href: DOWNLOADS.linux, Icon: Terminal },
};

function detect(): Platform | null {
  const agent = navigator.userAgent;
  if (/Android|iPhone|iPad/i.test(agent)) return null;
  if (/Windows/i.test(agent)) return "windows";
  if (/Macintosh|Mac OS/i.test(agent)) return "mac";
  if (/Linux|X11|CrOS/i.test(agent)) return "linux";
  return null;
}

const never = () => () => {};

/** The computer this page is open on, so the main button can download the right file. */
export function usePlatform(): Platform | null {
  return useSyncExternalStore(never, detect, () => null);
}

/** The download for this computer, or the list of every download when it can't tell. */
export function useDownload() {
  const platform = usePlatform();
  if (!platform) return { platform, href: "#desktop", label: "Download Blimp" };
  const { name, href } = PLATFORMS[platform];
  return { platform, href, label: `Download free for ${name}` };
}

"use client";

import Link from "next/link";
import type { ControlStyle } from "@/components/recorder/use-control-style";
import { useDesktop } from "@/lib/desktop";
import { AccountGate } from "./account-gate";
import { AreaPicker } from "./area-picker";
import { CameraBubble } from "./camera-bubble";
import { FloatingControls } from "./floating-controls";
import { FocusBackdrop } from "./focus-backdrop";
import { Launcher } from "./launcher";
import { NotesWindow } from "./notes-window";
import { SharedCard } from "./shared-card";

export type DesktopView =
  | { kind: "launcher"; hasAi: boolean }
  | { kind: "controls"; style: ControlStyle }
  | { kind: "camera"; deviceId?: string }
  | { kind: "notes" }
  | { kind: "area" }
  | { kind: "focus" }
  | { kind: "shared"; recordingId: string };

/** The desktop app's windows. In a normal browser they point to the download instead. */
export function DesktopPage({ view }: { view: DesktopView }) {
  const desktop = useDesktop();
  if (!desktop) {
    return view.kind === "launcher" ? (
      <main className="room grid min-h-dvh place-items-center p-6 text-center text-ink">
        <div className="mat max-w-sm p-6">
          <h1 className="display text-2xl">This is the desktop app&apos;s window</h1>
          <p className="mt-3 text-soft">Blimp records from its desktop app. Get it here.</p>
          <Link
            href="/#desktop"
            className="mt-4 inline-block font-semibold text-accent-strong underline"
          >
            Download Blimp
          </Link>
        </div>
      </main>
    ) : null;
  }
  if (view.kind === "controls") return <FloatingControls desktop={desktop} style={view.style} />;
  if (view.kind === "camera") return <CameraBubble desktop={desktop} deviceId={view.deviceId} />;
  if (view.kind === "notes") return <NotesWindow desktop={desktop} />;
  if (view.kind === "area") return <AreaPicker desktop={desktop} />;
  if (view.kind === "focus") return <FocusBackdrop desktop={desktop} />;
  if (view.kind === "shared")
    return <SharedCard desktop={desktop} recordingId={view.recordingId} />;
  return (
    <AccountGate desktop={desktop}>
      {(account) => (
        <Launcher
          desktop={desktop}
          hasAi={view.hasAi}
          email={account.user?.email ?? ""}
          hasStorage={Boolean(account.storage)}
        />
      )}
    </AccountGate>
  );
}

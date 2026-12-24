"use client";

import { Camera, Clapperboard, Keyboard, Zap } from "lucide-react";
import { type ReactNode, useState } from "react";
import { type ControlStyle, useControlStyle } from "@/components/recorder/use-control-style";
import { type RecordingMode, useRecordingMode } from "@/components/recorder/use-recording-mode";
import { Button } from "@/components/ui/button";
import { ShortcutsDialog } from "@/components/ui/shortcuts-dialog";
import { useDesktop } from "@/lib/desktop";
import { SettingsCard, SettingsHeading } from "./settings-frame";

const MODES: { value: RecordingMode; label: string; note: string; icon: ReactNode }[] = [
  {
    value: "instant",
    label: "Instant",
    note: "Stop, and the link is ready to share.",
    icon: <Zap />,
  },
  {
    value: "studio",
    label: "Studio",
    note: "Higher quality, and Studio opens when you stop.",
    icon: <Clapperboard />,
  },
  {
    value: "screenshot",
    label: "Screenshot",
    note: "A still to mark up. In the desktop app.",
    icon: <Camera />,
  },
];

/** Choices kept on this computer: how recording starts, and the keys that do things. */
export function PreferencesSettings() {
  const [mode, setMode] = useRecordingMode();
  const desktop = useDesktop();
  const [isShowingKeys, setIsShowingKeys] = useState(false);

  return (
    <>
      <SettingsHeading
        title="Preferences"
        description="Kept on this computer, and shared by the website and the desktop app."
      />

      <SettingsCard
        title="Start recordings in"
        description="The recorder opens on this. You can switch before each recording."
      >
        <div
          role="radiogroup"
          aria-label="Start recordings in"
          className="grid gap-2.5 sm:grid-cols-3"
        >
          {MODES.map(({ value, label, note, icon }) => {
            const isAppOnly = value === "screenshot" && !desktop;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                disabled={isAppOnly}
                onClick={() => setMode(value)}
                className="grid gap-1 rounded-2xl border border-line bg-panel p-4 text-left transition-colors hover:bg-hover disabled:cursor-default disabled:opacity-50 disabled:hover:bg-panel aria-checked:border-accent aria-checked:bg-accent/8 aria-checked:shadow-[inset_0_0_0_1px_var(--accent)] [&_svg]:size-5 [&_svg]:text-accent"
              >
                {icon}
                <span className="mt-1.5 font-semibold">{label}</span>
                <span className="text-sm text-soft">{note}</span>
              </button>
            );
          })}
        </div>
      </SettingsCard>

      {desktop && <ControlStyleCard />}

      <SettingsCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Keyboard shortcuts</h2>
            <p className="text-sm text-soft">For watching, Studio and screenshots.</p>
          </div>
          <Button variant="outline" onClick={() => setIsShowingKeys(true)}>
            <Keyboard /> See shortcuts
          </Button>
        </div>
      </SettingsCard>
      <ShortcutsDialog open={isShowingKeys} onOpenChange={setIsShowingKeys} />
    </>
  );
}

const STYLES: { value: ControlStyle; label: string; note: string }[] = [
  {
    value: "edge",
    label: "Edge tab",
    note: "A small tab on the side of the screen. Hover to open it, drag to move it. It has Focus.",
  },
  { value: "notch", label: "Top notch", note: "A notch at the top. Hover it for the controls." },
  { value: "bar", label: "Bottom bar", note: "Every control in a bar near the bottom." },
];

/** How the desktop app's controls float over the screen while it records. */
function ControlStyleCard() {
  const [style, setStyle] = useControlStyle();
  return (
    <SettingsCard
      title="Recording controls"
      description="How the controls float over your screen while the desktop app records. They're never in the video."
    >
      <div
        role="radiogroup"
        aria-label="Recording controls"
        className="grid gap-2.5 sm:grid-cols-3"
      >
        {STYLES.map(({ value, label, note }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={style === value}
            onClick={() => setStyle(value)}
            className="grid content-start gap-1 rounded-2xl border border-line bg-panel p-3 text-left transition-colors hover:bg-hover aria-checked:border-accent aria-checked:bg-accent/8 aria-checked:shadow-[inset_0_0_0_1px_var(--accent)]"
          >
            <StylePicture style={value} />
            <span className="mt-2 flex items-center gap-2 font-semibold">
              {label}
              {value === "edge" && (
                <span className="rounded-full bg-accent/12 px-2 py-0.5 text-xs font-semibold text-accent">
                  Default
                </span>
              )}
            </span>
            <span className="text-sm text-soft">{note}</span>
          </button>
        ))}
      </div>
    </SettingsCard>
  );
}

/** A tiny screen with the controls where each style puts them. */
function StylePicture({ style }: { style: ControlStyle }) {
  return (
    <span
      aria-hidden
      className="relative block aspect-[16/9] overflow-hidden rounded-xl bg-gradient-to-br from-[#ece6fb] to-[#d9cff6]"
    >
      <span className="absolute inset-x-[14%] top-[22%] bottom-[18%] rounded-md bg-white/80 shadow-sm" />
      {style === "edge" && (
        <span className="absolute top-[30%] right-0 flex h-[22%] w-[7%] items-center justify-center rounded-l-md bg-black">
          <span className="size-1.5 rounded-full bg-live" />
        </span>
      )}
      {style === "notch" && (
        <span className="absolute top-0 left-1/2 flex h-[13%] w-[34%] -translate-x-1/2 items-center gap-1 rounded-b-md bg-black px-1.5">
          <span className="size-1.5 rounded-full bg-live" />
        </span>
      )}
      {style === "bar" && (
        <span className="absolute bottom-[6%] left-1/2 flex h-[13%] w-[48%] -translate-x-1/2 items-center gap-1 rounded-full bg-[#121018] px-1.5">
          <span className="size-1.5 rounded-full bg-live" />
          <span className="h-0.5 w-1/3 rounded-full bg-white/40" />
        </span>
      )}
    </span>
  );
}

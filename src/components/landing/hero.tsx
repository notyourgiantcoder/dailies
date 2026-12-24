"use client";

import { Aperture, ArrowDown, ArrowRight, Clapperboard, Sparkles, Zap } from "lucide-react";
import { useState } from "react";
import { RescueNotice } from "@/components/recorder/rescue-notice";
import { delay } from "./focus-text";
import { PLATFORMS, type Platform, useDownload } from "./platforms";

/** Each tab finishes the headline its own way. */
const MODES = [
  {
    id: "instant",
    label: "Instant",
    icon: <Zap />,
    ending: "share it in seconds.",
    text: "Press stop and the link is already on your clipboard. It uploads while you talk, so it plays the moment you send it.",
  },
  {
    id: "studio",
    label: "Studio",
    icon: <Clapperboard />,
    ending: "fix it later.",
    text: "Move your face, change the backdrop or zoom in, even after you've sent the link. Your first take doesn't have to be good.",
  },
  {
    id: "screenshot",
    label: "Screenshot",
    icon: <Aperture />,
    ending: "or just snap it.",
    text: "Grab a screen, a window or an area, then draw, highlight, blur and number the steps. Share it as a link or copy it anywhere.",
  },
] as const;

type ModeId = (typeof MODES)[number]["id"];

/** "Also available on", with every computer but this one. */
function OtherPlatforms({ platform }: { platform: Platform | null }) {
  const others = (Object.keys(PLATFORMS) as Platform[]).filter((id) => id !== platform);
  return (
    <p style={delay(1500)} className="focus-in mt-4 flex items-center gap-3 text-sm text-ink/55">
      {platform ? "Also available on" : "Available on"}
      <span className="flex items-center gap-1">
        {others.map((id) => {
          const { name, href, Icon } = PLATFORMS[id];
          return (
            <a
              key={id}
              href={href}
              title={`Download for ${name}`}
              aria-label={`Download for ${name}`}
              className="grid size-7 place-items-center rounded-md text-ink/50 transition-colors hover:bg-ink/[0.05] hover:text-ink"
            >
              <Icon className="size-4" />
            </a>
          );
        })}
      </span>
    </p>
  );
}

/** The top of the home page: pick a mode, read what it does, and download. */
export function Hero() {
  const [mode, setMode] = useState<ModeId>("studio");
  const [hasPicked, setHasPicked] = useState(false);
  const current = MODES.find(({ id }) => id === mode)!;
  const download = useDownload();
  const DownloadIcon = download.platform ? PLATFORMS[download.platform].Icon : ArrowDown;

  return (
    <section className="relative z-10 flex flex-col items-center px-4 pt-12 text-center sm:px-7 sm:pt-14">
      <RescueNotice />
      <div style={delay(300)} className="focus-in relative">
        <div
          role="tablist"
          aria-label="Recording modes"
          className="flex items-center gap-0.5 rounded-full bg-white/70 p-1 shadow-[0_1px_2px_rgb(17_13_28/0.05)] ring-1 ring-white/80 backdrop-blur-md"
        >
          {MODES.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === mode}
              onClick={() => {
                setMode(id);
                setHasPicked(true);
              }}
              className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-300 [&_svg]:size-3.5 ${id === mode ? "bg-white text-ink shadow-[0_1px_3px_rgb(59_31_168/0.14),0_0_0_1px_rgb(59_31_168/0.06)]" : "text-ink/55 hover:text-ink"}`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        {!hasPicked && (
          <span className="nudge pointer-events-none absolute top-[45%] right-[calc(100%-0.6rem)] h-24 w-40 max-sm:hidden">
            <svg viewBox="0 0 160 96" fill="none" className="absolute inset-0 size-full">
              <path
                pathLength={1}
                d="M52 66c6-14 18-27 34-36 17-10 38-15 60-14"
                className="nudge-line"
              />
              <path
                pathLength={1}
                d="M131 6c6 3 12 6 18 10-6 4-11 9-15 15"
                className="nudge-head"
              />
            </svg>
            <span className="nudge-words absolute bottom-0 left-0 -rotate-6 text-[2rem] leading-none">
              click me
            </span>
          </span>
        )}
      </div>

      <h1 className="mt-10 text-[clamp(2.6rem,5.6vw,4.5rem)] leading-[0.98] font-normal tracking-[-0.03em] text-ink">
        <span style={delay(450)} className="focus-in block">
          Record now,
        </span>
        <span
          key={mode}
          style={mode === "studio" && !hasPicked ? delay(600) : undefined}
          className="serif focus-in block pb-1 italic"
        >
          {current.ending}
        </span>
      </h1>

      <p
        key={`${mode}-text`}
        style={!hasPicked ? delay(800) : undefined}
        className="serif focus-in mt-7 max-w-[46ch] text-[1.1875rem] leading-normal text-ink/75"
      >
        {current.text}
      </p>

      <div
        style={delay(1100)}
        className="focus-in mt-9 flex flex-wrap items-center justify-center gap-3"
      >
        <a
          href={download.href}
          className="tinted inline-flex h-12 items-center gap-2.5 rounded-[12px] px-6 text-base font-medium text-ink transition-[filter,scale] active:scale-[0.98]"
        >
          <DownloadIcon className="size-[1.125rem]" />
          {download.label}
        </a>
        <a
          href="/record"
          className="inline-flex h-12 items-center gap-3 rounded-[12px] bg-white pr-3 pl-6 text-base font-medium text-ink shadow-[0_0_0_1px_rgb(17_13_28/0.08),0_1px_2px_rgb(17_13_28/0.05)] transition-colors hover:bg-white/80"
        >
          Record in your browser
          <span className="grid size-6 place-items-center rounded-full ring-1 ring-ink/15">
            <ArrowRight className="size-3.5" />
          </span>
        </a>
      </div>

      <p
        style={delay(1300)}
        className="focus-in mt-6 flex items-center gap-1.5 text-sm text-ink/60"
      >
        <Sparkles className="size-3.5 text-accent" />
        Have a coding agent?
        <a
          href="#desktop"
          className="group inline-flex items-center gap-1 text-ink underline decoration-ink/30 underline-offset-[3px] hover:decoration-ink"
        >
          Let it set Blimp up
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </a>
      </p>
      <OtherPlatforms platform={download.platform} />
    </section>
  );
}

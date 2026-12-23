"use client";

import { AudioLines, PanelBottom, PanelTop, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import type { ControlStyle } from "@/components/recorder/use-control-style";
import { IconButton } from "@/components/ui/button";
import { Choices, type Option } from "@/components/ui/choices";
import { formatTime } from "@/lib/format";
import { SampleScreen } from "./sample-recording";

const STYLES: Option<ControlStyle>[] = [
  { value: "notch", label: "Show the notch", icon: <PanelTop /> },
  { value: "bar", label: "Show the bar", icon: <PanelBottom /> },
];

/** A laptop screen with a running clock. Both control styles share the same time. */
export function ControlsDemo() {
  const [style, setStyle] = useState<ControlStyle>("notch");
  const [seconds, setSeconds] = useState(42);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const place =
    style === "notch" ? "hardware notch top-0 rounded-b-2xl" : "mat bottom-4 rounded-2xl";

  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-[1.4rem] border-[9px] border-[#0a0810] bg-white [container-type:size]">
        <div className="size-full pt-[9%]">
          <SampleScreen />
        </div>
        <div
          key={style}
          className={`absolute left-1/2 flex h-11 -translate-x-1/2 items-center gap-2 pr-1 pl-4 ${place} ${style === "notch" ? "drop-in" : "rise-in"}`}
        >
          <span
            className={`size-2.5 rounded-full ${isPaused ? "bg-soft" : "animate-pulse bg-live"}`}
          />
          <span className="min-w-10 font-semibold tabular-nums">{formatTime(seconds * 1000)}</span>
          <AudioLines className={`size-5 ${isPaused ? "opacity-40" : "sound"}`} />
          <IconButton
            label={isPaused ? "Resume the example" : "Pause the example"}
            onClick={() => setIsPaused(!isPaused)}
            className="!size-9"
          >
            {isPaused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </IconButton>
        </div>
      </div>
      <div className="mx-auto mt-5 w-fit">
        <Choices name="Example controls" options={STYLES} value={style} onChange={setStyle} />
      </div>
    </div>
  );
}

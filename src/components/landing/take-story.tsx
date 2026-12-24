"use client";

import { Check, Link2, MessageCircle, Pause, Play, Send, Video } from "lucide-react";
import { Tabs } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { backdropStyle } from "@/lib/backdrops";
import { formatTime } from "@/lib/format";
import { delay } from "./focus-text";
import { SampleCamera, SampleScreen } from "./sample-recording";

const SCENES = [
  {
    id: "record",
    tab: "Record",
    icon: <Video />,
    title: "Press record.",
    body: "The link is made before you start talking, and the video follows it up as you go.",
    picture: <RecordScene />,
  },
  {
    id: "send",
    tab: "Send",
    icon: <Send />,
    title: "Paste the link.",
    body: "Drop it in a chat or an email. Send it early and people wait on a page that starts by itself.",
    picture: <SendScene />,
  },
  {
    id: "watch",
    tab: "Watch",
    icon: <MessageCircle />,
    title: "Get an answer.",
    body: "They watch in the browser and reply on the exact second, with no account.",
    picture: <WatchScene />,
  },
];

/** One recording from start to finish. Plays itself until someone picks a step. */
export function TakeStory() {
  const section = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInView, setIsInView] = useState(false);
  const scene = SCENES[current];

  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), {
      threshold: 0.4,
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Tabs.Root
      ref={section}
      value={scene.id}
      onValueChange={(id) => {
        setCurrent(SCENES.findIndex((option) => option.id === id));
        setIsPlaying(false);
      }}
    >
      <div
        style={backdropStyle("pistachio")}
        className="set relative aspect-[4/5] overflow-hidden rounded-[1.75rem] sm:aspect-[2/1]"
      >
        {SCENES.map(({ id, picture }) => (
          <Tabs.Content key={id} value={id} className="absolute inset-0 focus-visible:outline-none">
            {picture}
          </Tabs.Content>
        ))}
      </div>

      <div className="mt-6 grid items-center gap-x-10 gap-y-5 md:grid-cols-[1fr_auto]">
        <p key={scene.id} className="step-in max-w-[56ch] text-lg leading-relaxed text-soft">
          <strong className="font-semibold text-ink">{scene.title}</strong> {scene.body}
        </p>
        <div className="flex items-center gap-2">
          <Tabs.List
            aria-label="One recording, step by step"
            className="flex gap-1 rounded-2xl bg-panel p-1.5 ring-1 ring-line"
          >
            {SCENES.map(({ id, tab, icon }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="group relative flex h-10 items-center gap-2 overflow-hidden rounded-xl px-3.5 text-[0.9375rem] font-medium text-soft transition-colors hover:text-ink data-[state=active]:bg-hover data-[state=active]:text-accent-strong sm:px-4 [&_svg]:size-[1.125rem]"
              >
                {id === scene.id && isPlaying && (
                  <span
                    aria-hidden="true"
                    style={{ animationPlayState: isInView ? "running" : "paused" }}
                    onAnimationEnd={() => setCurrent((current + 1) % SCENES.length)}
                    className="story-fill"
                  />
                )}
                <span className="relative">{icon}</span>
                <span className="relative">{tab}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <IconButton
            label={isPlaying ? "Pause the walkthrough" : "Play the walkthrough"}
            onClick={() => setIsPlaying(!isPlaying)}
          >
            {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </IconButton>
        </div>
      </div>
    </Tabs.Root>
  );
}

/** The bit of desk every scene sits on. */
function Window({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`step-in absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-panel shadow-[0_2rem_4rem_-1.5rem_rgb(20_22_28/0.45)] ${className}`}
    >
      {children}
    </div>
  );
}

function RecordScene() {
  const [seconds, setSeconds] = useState(6);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((now) => now + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <Window className="aspect-video w-[88%] [container-type:size] max-sm:top-[38%] sm:w-[62%]">
        <SampleScreen />
      </Window>
      <div className="hardware notch drop-in absolute top-0 left-1/2 flex h-11 -translate-x-1/2 items-center gap-2.5 rounded-b-2xl px-5">
        <span className="size-2.5 animate-pulse rounded-full bg-live" />
        <span className="font-semibold tabular-nums">{formatTime(seconds * 1000)}</span>
      </div>
      <div className="step-in absolute right-[6%] bottom-[34%] aspect-square w-[30%] overflow-hidden rounded-full border-4 border-panel sm:right-[8%] sm:bottom-[8%] sm:w-[19%]">
        <SampleCamera />
      </div>
      <div
        style={delay(500)}
        className="pop mat absolute bottom-[6%] left-1/2 w-[17rem] -translate-x-1/2 p-3.5 sm:bottom-[9%] sm:left-[6%] sm:translate-x-0"
      >
        <p className="flex items-center gap-2 font-semibold">
          <Link2 className="size-5 text-accent" /> Link ready to send
        </p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="playthrough h-full w-[84%] rounded-full bg-accent" />
        </div>
        <p className="mt-2 text-sm text-soft">Uploading while you talk</p>
      </div>
    </>
  );
}

function SendScene() {
  return (
    <Window className="w-[88%] max-w-[34rem] p-5 sm:p-8">
      <p className="border-b border-line pb-3 font-semibold">Opening week</p>
      <div className="mt-5 flex flex-col items-start gap-3">
        <p style={delay(0)} className="pop rounded-2xl rounded-bl-md bg-hover px-4 py-2.5">
          Can you walk me through the plan?
        </p>
        <p
          style={delay(900)}
          className="pop self-end rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-on-accent"
        >
          Easier to show you.
        </p>
        <p
          style={delay(1500)}
          className="pop flex items-center gap-2 self-end rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-on-accent"
        >
          <Link2 className="size-4 shrink-0" />
          <span className="underline underline-offset-4">Opening week, 2 minutes</span>
        </p>
        <p
          style={delay(2700)}
          className="pop flex items-center gap-2 rounded-2xl rounded-bl-md bg-hover px-4 py-2.5"
        >
          <Check className="size-4 text-accent" /> Watching now
        </p>
      </div>
    </Window>
  );
}

function WatchScene() {
  return (
    <>
      <Window className="w-[88%] max-sm:top-[42%] sm:left-[41%] sm:w-[62%]">
        <div style={backdropStyle("midnight")} className="set relative aspect-video">
          <div className="absolute inset-[9%] overflow-hidden rounded-lg [container-type:size]">
            <SampleScreen />
          </div>
          <div className="absolute right-[5%] bottom-[7%] aspect-square w-[20%] overflow-hidden rounded-full">
            <SampleCamera />
          </div>
        </div>
        <div className="flex items-center gap-3 p-3.5">
          <Play className="size-5 text-accent" fill="currentColor" />
          <div className="relative h-1.5 flex-1 rounded-full bg-line">
            <div className="playthrough h-full w-[46%] rounded-full bg-accent" />
            <span
              style={delay(1700)}
              className="pop absolute -top-[5px] left-[45%] size-4 rounded-full border-[3px] border-accent bg-panel"
            />
          </div>
          <span className="text-sm font-medium tabular-nums">2:04</span>
        </div>
      </Window>
      <div
        style={delay(1900)}
        className="pop mat absolute bottom-[7%] left-1/2 w-[17rem] -translate-x-1/2 p-4 sm:right-[5%] sm:bottom-[24%] sm:left-auto sm:translate-x-0"
      >
        <p className="flex items-baseline justify-between font-semibold">
          Kabir <span className="text-sm font-normal text-soft tabular-nums">0:54</span>
        </p>
        <p className="mt-1">Friday at 8 works. Let&apos;s go.</p>
      </div>
    </>
  );
}

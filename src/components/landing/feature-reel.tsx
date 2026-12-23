"use client";

import { History, Link2, type LucideIcon, MessageCircle, Timer } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { CommentsDemo } from "./comments-demo";
import { ControlsDemo } from "./controls-demo";
import { CrashDemo } from "./crash-demo";
import { type Leak, LightLeaks } from "./light-leaks";
import { UploadTimeline } from "./upload-timeline";
import { usePinnedScroll } from "./use-pinned-scroll";

type Feature = {
  name: string;
  icon: LucideIcon;
  title: string;
  body: string;
  demo: ReactNode;
  leak: Leak;
};

const FEATURES: Feature[] = [
  {
    name: "Instant link",
    icon: Link2,
    title: "Stop talking. The link's already there.",
    body: "It exists before you say a word, and the video uploads to it while you're still recording.",
    demo: <UploadTimeline />,
    leak: { glow: "#8f78f2", edge: "#6d8dfb", flare: "#ffc2e2", haze: "#f3eeff" },
  },
  {
    name: "Notch or bar",
    icon: Timer,
    title: "Keep an eye on the time, not on the tool.",
    body: "The clock and pause sit in a notch at the top of the page. Prefer a bar at the bottom? Try both.",
    demo: <ControlsDemo />,
    leak: { glow: "#c07bf0", edge: "#6b43e0", flare: "#ff9ecb", haze: "#fbeefd" },
  },
  {
    name: "Crash rescue",
    icon: History,
    title: "Lose the tab. Keep the take.",
    body: "A copy is saved on your computer every second or so. Come back and finish the upload.",
    demo: <CrashDemo />,
    leak: { glow: "#f291d0", edge: "#7a45e6", flare: "#ffbfd9", haze: "#fff0fa" },
  },
  {
    name: "Comments",
    icon: MessageCircle,
    title: "Point at the exact second.",
    body: "Comments stick to the moment they're about. Nobody needs an account to leave one.",
    demo: <CommentsDemo />,
    leak: { glow: "#93a6ff", edge: "#5a46d8", flare: "#d5b8ff", haze: "#f0f1ff" },
  },
];

/** The features, one at a time, in a frame that opens up and holds still as you scroll. */
export function FeatureReel() {
  const section = useRef<HTMLElement>(null);
  const { active, goTo } = usePinnedScroll(section, FEATURES.length);

  return (
    <section
      ref={section}
      aria-label="Features"
      style={{ height: `${(FEATURES.length + 1) * 100}vh` }}
      className="relative"
    >
      <div className="reel-frame sticky top-0 flex h-svh flex-col overflow-hidden">
        <LightLeaks leak={FEATURES[active].leak} />
        <div className="relative mx-auto grid w-full max-w-6xl flex-1 items-center px-5 sm:px-7">
          {FEATURES.map((feature, index) => (
            <article
              key={feature.name}
              inert={index !== active}
              data-place={index === active ? "now" : index < active ? "past" : "next"}
              className="reel-scene col-start-1 row-start-1 grid items-center gap-x-14 gap-y-6 md:grid-cols-[5fr_7fr]"
            >
              <div>
                <feature.icon
                  className="mb-5 size-9 text-accent max-md:hidden"
                  strokeWidth={1.75}
                />
                <h2 className="display text-[1.7rem] leading-[1.05] sm:text-[2.6rem]">
                  {feature.title}
                </h2>
                <p className="mt-3 max-w-[40ch] leading-relaxed sm:mt-5 sm:text-lg">
                  {feature.body}
                </p>
              </div>
              {feature.demo}
            </article>
          ))}
        </div>
        <Filmstrip active={active} onPick={goTo} />
      </div>
    </section>
  );
}

/** Four frames of film with a playhead that follows the scroll. */
function Filmstrip({ active, onPick }: { active: number; onPick: (index: number) => void }) {
  return (
    <nav
      aria-label="Features"
      className="hardware sprockets relative mx-auto mb-6 flex gap-1 rounded-xl px-2 py-3.5 sm:mb-9"
    >
      {FEATURES.map(({ name, icon: Icon }, index) => (
        <button
          key={name}
          type="button"
          aria-current={index === active ? "step" : undefined}
          onClick={() => onPick(index)}
          className="flex h-11 w-[4.6rem] items-center justify-center gap-2 rounded-md bg-hover text-sm font-medium text-soft transition-colors duration-300 hover:text-ink aria-[current]:bg-accent aria-[current]:text-on-accent sm:w-38 [&_svg]:size-5 sm:[&_svg]:size-4"
        >
          <Icon />
          <span className="max-sm:sr-only">{name}</span>
        </button>
      ))}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 inset-y-0">
        <span className="reel-playhead absolute -inset-y-1.5 w-0.5 rounded-full bg-live" />
      </span>
    </nav>
  );
}

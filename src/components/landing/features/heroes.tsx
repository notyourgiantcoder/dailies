"use client";

import {
  Captions,
  Check,
  Code2,
  Contrast,
  Copy,
  Droplet,
  Film,
  Focus,
  ImagePlay,
  LayoutPanelLeft,
  Link2,
  ListOrdered,
  Mail,
  MoveUpRight,
  Palette,
  Pause,
  RotateCcw,
  Scissors,
  Square,
  Trash2,
  Type,
  UserRound,
  ZoomIn,
} from "lucide-react";
import type { CSSProperties } from "react";
import { SlackMark } from "@/components/share/brands";
import { Clock, Dashboard, Face, Mock, Pointer, TitleBar, Wallpaper } from "./mocks";

export type HeroProps = { active: number; onAim: (index: number) => void };

const at = (index: number) => ({ "--at": index }) as CSSProperties;

/* Record: the edge tab, open, with the pill gliding from button to button. */

export const ISLAND = [
  { icon: Pause, name: "Pause" },
  { icon: Square, name: "Stop", isStop: true },
  { icon: RotateCcw, name: "Start again" },
  { icon: Trash2, name: "Delete" },
  { icon: Link2, name: "Copy link" },
  { icon: Focus, name: "Focus" },
];

export function RecordHero({ active, onAim }: HeroProps) {
  return (
    <div
      className="fx-record"
      data-focus={ISLAND[active]?.name === "Focus" || undefined}
      data-paused={ISLAND[active]?.name === "Pause" || undefined}
    >
      <div className="fx-record-screen">
        <Wallpaper />
        <div className="fx-record-side" aria-hidden>
          <TitleBar title="Inbox" />
          {[
            ["Ana Ruiz", "Brightline: contract signed"],
            ["Finance", "Weekly numbers"],
            ["Leo Park", "Design review moved"],
            ["Sam Okafor", "Lunch on Friday?"],
            ["Priya", "Board deck, v3"],
          ].map(([name, subject], index) => (
            <span key={name} className={index === 0 ? "is-on" : ""}>
              <b>{name}</b>
              {subject}
            </span>
          ))}
        </div>
        <div className="fx-record-window">
          <TitleBar title="Ledgerly — Revenue" />
          <Mock>
            <Dashboard />
          </Mock>
        </div>
        <Face who="maya" className="fx-record-face" />
      </div>
      <div className="fx-island">
        <div className="fx-island-head">
          <i className="fx-island-dot" />
          <Clock isRunning={ISLAND[active]?.name !== "Pause"} />
        </div>
        <div className="fx-island-meter" aria-hidden>
          {[0.5, 0.9, 0.7, 1, 0.6].map((height, index) => (
            <i
              key={index}
              style={{ "--h": height, animationDelay: `${index * 110}ms` } as CSSProperties}
            />
          ))}
        </div>
        <div className="fx-island-items" style={at(active)}>
          <span className="fx-island-pill" />
          {ISLAND.map(({ icon: Icon, name, isStop }, index) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              data-on={index === active || undefined}
              onPointerEnter={() => onAim(index)}
              onFocus={() => onAim(index)}
              className="fx-island-item"
            >
              {isStop ? <span className="fx-island-stop" /> : <Icon />}
            </button>
          ))}
          <span className="fx-island-hint" key={active}>
            {ISLAND[active]?.name}
            {ISLAND[active]?.name === "Focus" && <kbd>Win + Shift + click</kbd>}
          </span>
        </div>
      </div>
    </div>
  );
}

/* Studio: the tools down the side, and the video changing as each is picked. */

export const TOOLS = [
  { icon: Palette, name: "Style" },
  { icon: ZoomIn, name: "Zoom" },
  { icon: LayoutPanelLeft, name: "Layout" },
  { icon: UserRound, name: "Camera" },
  { icon: Captions, name: "Subtitles" },
  { icon: Scissors, name: "Cut" },
];

export function StudioHero({ active, onAim }: HeroProps) {
  return (
    <div className="fx-studio" data-tool={TOOLS[active]?.name.toLowerCase()}>
      <div className="fx-studio-rail">
        {TOOLS.map(({ icon: Icon, name }, index) => (
          <button
            key={name}
            type="button"
            data-on={index === active || undefined}
            onPointerEnter={() => onAim(index)}
            onFocus={() => onAim(index)}
          >
            <Icon />
            <span>{name}</span>
          </button>
        ))}
      </div>
      <div className="fx-studio-stage">
        <div className="fx-studio-frame">
          <div className="fx-studio-window">
            <TitleBar title="Ledgerly" />
            <Mock>
              <Dashboard />
            </Mock>
          </div>
          <Face who="maya" className="fx-studio-face" />
          <span className="fx-studio-caption">
            <b>That&apos;s</b> <b>where</b> <b>revenue</b> <b>jumped</b>
          </span>
        </div>
        <div className="fx-studio-track" aria-hidden>
          <span className="fx-studio-clip is-a" />
          <span className="fx-studio-clip is-b" />
          <span className="fx-studio-clip is-c" />
          <span className="fx-studio-head" />
        </div>
      </div>
    </div>
  );
}

/* Script: every word written out, and the video following what's deleted. */

export const SCRIPT_ACTIONS = [
  { id: "sentence", name: "Delete a sentence", result: "3.6 s shorter" },
  { id: "ums", name: "Take out the ums", result: "1.9 s shorter" },
  { id: "pauses", name: "Trim the pauses", result: "4.2 s shorter" },
  { id: "word", name: "Jump to a word", result: "Playing from 1:32" },
];

const WAVE = Array.from({ length: 60 }, (_, index) => {
  const isQuiet = (index >= 9 && index <= 11) || (index >= 41 && index <= 44);
  const isCut = index >= 22 && index <= 31;
  const isUm = index === 6 || index === 7 || index === 35 || index === 38;
  const height = isQuiet
    ? 0.07
    : 0.22 + Math.abs(Math.sin(index * 1.7) * Math.cos(index * 0.6)) * 0.78;
  return { isQuiet, isCut, isUm, height: Math.round(height * 100) / 100 };
});

export function ScriptHero({ active, onAim }: HeroProps) {
  return (
    <div className="fx-script" data-action={SCRIPT_ACTIONS[active]?.id}>
      <div className="fx-script-doc">
        <div className="fx-script-head">
          <Face who="theo" className="fx-script-face" />
          <div>
            <b>Q4 revenue walkthrough</b>
            <span>Theo · 2:41 · Script</span>
          </div>
          <em key={active} className="fx-script-result">
            {SCRIPT_ACTIONS[active]?.result}
          </em>
        </div>
        <p className="fx-script-text">
          So this is the new revenue view. <span className="fx-um">Um,</span> monthly revenue sits
          up top, <span className="fx-pause">1.8 s</span> and the deals are underneath.{" "}
          <span className="fx-cut">Sorry, let me just find the right tab again.</span>{" "}
          <span className="fx-um">So,</span> <span className="fx-um">uh,</span> November is where it{" "}
          <span className="fx-word">jumped</span>, mostly from Brightline.{" "}
          <span className="fx-pause">2.4 s</span> That&apos;s the one to watch.
        </p>
        <div className="fx-script-actions">
          {SCRIPT_ACTIONS.map(({ id, name }, index) => (
            <button
              key={id}
              type="button"
              data-on={index === active || undefined}
              onPointerEnter={() => onAim(index)}
              onFocus={() => onAim(index)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="fx-script-wave" aria-hidden>
        {WAVE.map(({ isQuiet, isCut, isUm, height }, index) => (
          <i
            key={index}
            data-quiet={isQuiet || undefined}
            data-cut={isCut || undefined}
            data-um={isUm || undefined}
            style={{ "--h": height } as CSSProperties}
          />
        ))}
        <span className="fx-script-playhead" />
      </div>
    </div>
  );
}

/* Screenshot: a checkout page, marked up one tool at a time. */

export const MARKS = [
  { icon: MoveUpRight, name: "Arrow" },
  { icon: Square, name: "Box" },
  { icon: Type, name: "Text" },
  { icon: ListOrdered, name: "Steps" },
  { icon: Contrast, name: "Spotlight" },
  { icon: Droplet, name: "Blur" },
];

export function ScreenshotHero({ active, onAim }: HeroProps) {
  // The arrow, box and note build on each other. Steps, spotlight and blur each get a clean page.
  const pointsAt = (from: number) => (active >= from && active <= 2) || undefined;
  const only = (index: number) => active === index || undefined;
  return (
    <div className="fx-shot">
      <div className="fx-shot-bar">
        {MARKS.map(({ icon: Icon, name }, index) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            data-on={index === active || undefined}
            onPointerEnter={() => onAim(index)}
            onFocus={() => onAim(index)}
          >
            <Icon />
          </button>
        ))}
        <span className="fx-shot-bar-rule" />
        <span className="fx-shot-swatch" />
        <span className="fx-shot-copy">
          <Copy /> Copy
        </span>
      </div>
      <div className="fx-shot-canvas">
        <div className="fx-shot-page">
          <div className="fx-shot-title">
            <b>Checkout</b>
            <span>Step 2 of 3</span>
          </div>
          <label>
            Name on card
            <span className="fx-shot-field">Maya Chen</span>
          </label>
          <label>
            Card number
            <span className="fx-shot-field fx-shot-card" data-blur={only(5)}>
              <span>4921 8830 0187 3303</span>
            </span>
          </label>
          <div className="fx-shot-row">
            <label>
              Expiry
              <span className="fx-shot-field">09 / 28</span>
            </label>
            <label>
              Promo code
              <span className="fx-shot-field fx-shot-promo">SPRING20</span>
            </label>
          </div>
          <div className="fx-shot-total">
            <span>Total</span>
            <b>$48.00</b>
          </div>
          <span className="fx-shot-pay">Pay $48.00</span>
        </div>
        <span className="fx-mark fx-mark-spot" data-shown={only(4)} />
        <span className="fx-mark fx-mark-box" data-shown={pointsAt(1)} />
        <svg
          className="fx-mark fx-mark-arrow"
          data-shown={pointsAt(0)}
          viewBox="0 0 120 60"
          aria-hidden
        >
          <path d="M6 54C38 52 76 42 106 12" />
          <path d="M88 10l19 1-5 18" />
        </svg>
        <span className="fx-mark fx-mark-text" data-shown={pointsAt(2)}>
          Use this code!
        </span>
        <span className="fx-mark fx-mark-step is-1" data-shown={only(3)}>
          1
        </span>
        <span className="fx-mark fx-mark-step is-2" data-shown={only(3)}>
          2
        </span>
        <span className="fx-mark fx-mark-step is-3" data-shown={only(3)}>
          3
        </span>
        <span className="fx-mark fx-mark-drag" data-shown={only(5)} />
      </div>
    </div>
  );
}

/* Share: the link, and everywhere it can go. */

export const PLACES = [
  { icon: Copy, name: "Copy link" },
  { icon: SlackMark, name: "Slack" },
  { icon: Mail, name: "Email" },
  { icon: Code2, name: "Embed" },
  { icon: Film, name: "MP4" },
  { icon: ImagePlay, name: "GIF" },
];

export function ShareHero({ active, onAim }: HeroProps) {
  return (
    <div className="fx-share" data-place={PLACES[active]?.name}>
      <div className="fx-share-card">
        <div className="fx-share-thumb">
          <Mock>
            <Dashboard />
          </Mock>
          <Face who="maya" className="fx-share-face" />
          <span className="fx-share-play" />
          <span className="fx-share-len">2:41</span>
        </div>
        <div className="fx-share-title">
          <b>Q4 revenue walkthrough</b>
          <span>Maya Chen · just now</span>
        </div>
        <div className="fx-share-link">
          <Link2 />
          <span>getblimp.vercel.app/v/q4-review</span>
          <b data-done={active === 0 || undefined}>
            {active === 0 ? (
              <>
                <Check /> Copied
              </>
            ) : (
              "Copy"
            )}
          </b>
        </div>
        <div className="fx-share-places" style={at(active)}>
          {PLACES.map(({ icon: Icon, name }, index) => (
            <button
              key={name}
              type="button"
              data-on={index === active || undefined}
              onPointerEnter={() => onAim(index)}
              onFocus={() => onAim(index)}
            >
              <span>
                <Icon className="size-[1.1em]" />
              </span>
              {name}
            </button>
          ))}
          <Pointer className="fx-share-pointer" />
        </div>
      </div>
    </div>
  );
}

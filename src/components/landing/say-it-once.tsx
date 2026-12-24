"use client";

import { Link2, Mail, Pause, Square } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { SlackMark } from "@/components/share/brands";
import { formatTime } from "@/lib/format";
import { AGENT_LOGOS, APP_LOGOS, type Logo } from "./logos";

type Tile = { name: string; mark: ReactNode };

const tileOf = ({ name, color, path }: Logo): Tile => ({
  name,
  mark: (
    <svg viewBox="0 0 24 24" fill={color}>
      <path d={path} />
    </svg>
  ),
});

const AGENTS = AGENT_LOGOS.map(tileOf);
const APPS: Tile[] = [
  { name: "Slack", mark: <SlackMark className="" /> },
  { name: "Email", mark: <Mail color="#d8432f" strokeWidth={2.25} /> },
  ...APP_LOGOS.map(tileOf),
];

type Part = "rec" | "agents" | "apps";
/** What opens by itself the first time the headline is seen, so touch screens get to see it. */
const TOUR: { part: Part | null; ms: number }[] = [
  { part: null, ms: 700 },
  { part: "agents", ms: 1700 },
  { part: "apps", ms: 1900 },
];

/**
 * How Blimp works in one sentence. The icons in it are live: each stack deals its next card
 * every so often, and fans out under the pointer while the words slide aside.
 */
export function SayItOnce() {
  const section = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(false);
  const [open, setOpen] = useState<Part | null>(null);
  const [turn, setTurn] = useState(0);
  const [tour, setTour] = useState(0);

  useEffect(() => {
    if (!section.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sight = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), {
      threshold: 0.6,
    });
    sight.observe(section.current);
    return () => sight.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView) return;
    const timer = setInterval(() => setTurn((now) => now + 1), 1100);
    return () => clearInterval(timer);
  }, [isInView]);

  useEffect(() => {
    if (!isInView || tour >= TOUR.length) return;
    const timer = setTimeout(() => {
      setTour(tour + 1);
      setOpen(TOUR[tour + 1]?.part ?? null);
    }, TOUR[tour].ms);
    return () => clearTimeout(timer);
  }, [isInView, tour]);

  /** Pointers open a part by hovering, fingers by tapping. Either ends the tour. */
  const handlers = (part: Part) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      setTour(TOUR.length);
      setOpen(part);
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setOpen(null);
    },
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") return;
      setTour(TOUR.length);
      setOpen(open === part ? null : part);
    },
  });

  return (
    <section ref={section} id="how" className="say scroll-mt-10">
      <h2 className="sr-only">Say it once, edit it with your AI, send it anywhere.</h2>
      <div aria-hidden="true" className="say-lines">
        <p>
          Say it once
          <span className="say-rec" data-open={open === "rec" || undefined} {...handlers("rec")}>
            <i />
            <Seconds isRunning={isInView} />
            <span className="say-rec-more">
              <Pause fill="currentColor" />
              <Square fill="currentColor" />
              <Link2 />
            </span>
          </span>
          ,
        </p>
        <p>
          edit it with
          {/* The two stacks take turns, so only one thing moves at a time. */}
          <Stack
            tiles={AGENTS}
            front={Math.ceil(turn / 2)}
            isOpen={open === "agents"}
            {...handlers("agents")}
          />
          your AI,
        </p>
        <p>
          send it
          <Stack
            tiles={APPS}
            front={Math.floor(turn / 2)}
            isOpen={open === "apps"}
            {...handlers("apps")}
          />
          anywhere.
        </p>
      </div>
      <p className="say-lede">
        Blimp is an MCP server, so your coding agent can cut, zoom and subtitle a take for you. The
        link plays in any browser.
      </p>
    </section>
  );
}

function Stack({
  tiles,
  front,
  isOpen,
  ...handlers
}: { tiles: Tile[]; front: number; isOpen: boolean } & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className="say-stack"
      data-open={isOpen || undefined}
      style={{ "--count": tiles.length } as CSSProperties}
      {...handlers}
    >
      {tiles.map(({ name, mark }, index) => {
        const place = (index - (front % tiles.length) + tiles.length) % tiles.length;
        return (
          <span
            key={name}
            className="say-tile"
            data-place={place === tiles.length - 1 ? "leaving" : place < 4 ? "shown" : "hidden"}
            style={
              { "--i": index, "--place": place, zIndex: tiles.length - place } as CSSProperties
            }
          >
            {mark}
            <small>{name}</small>
          </span>
        );
      })}
    </span>
  );
}

function Seconds({ isRunning }: { isRunning: boolean }) {
  const [seconds, setSeconds] = useState(7);
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setSeconds((now) => (now + 1) % 600), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);
  return <span className="tabular-nums">{formatTime(seconds * 1000)}</span>;
}

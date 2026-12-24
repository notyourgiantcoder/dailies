"use client";

import { useId } from "react";

/** The airship's outline, nose to the left, in its own frame around its middle. */
const ENVELOPE =
  "M-420 0C-420 -140 -260 -220 0 -220C260 -220 460 -130 540 0C460 130 260 220 0 220C-260 220 -420 140 -420 0Z";
const GONDOLA =
  "M-120 190H80a40 40 0 0 1 40 40V275a40 40 0 0 1 -40 40H-120a40 40 0 0 1 -40 -40V230a40 40 0 0 1 40 -40Z";
const FINS = ["M330 -120L480 -330H585L520 -60Z", "M330 120L480 330H585L520 60Z"];
const EYES = [
  { x: -275, y: -55 },
  { x: -135, y: -95 },
];
/** Where the airship flies on the tile: tilted nose up, small enough to show all of it. */
const FLIGHT = "translate(400 430) rotate(-12) scale(0.62)";

/**
 * The app icon: a whole dark airship flying across a lime tile, nose up and eyes up, with
 * speed lines behind it and a red recording light on its gondola.
 */
export function Mark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const name = (part: string) => `${id}-${part}`;
  const url = (part: string) => `url(#${name(part)})`;

  return (
    <svg viewBox="0 0 824 824" className={className} aria-hidden="true">
      <defs>
        <clipPath id={name("tile")}>
          <rect width="824" height="824" rx="185" />
        </clipPath>
        <linearGradient id={name("lime")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d4fa78" />
          <stop offset="1" stopColor="#84d42a" />
        </linearGradient>
        <radialGradient id={name("shine")} cx="0.22" cy="0.1" r="0.65">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <ShipPaints name={name} />
        <filter id={name("drop")} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow
            dx="-6"
            dy="22"
            stdDeviation="22"
            floodColor="#2d5a00"
            floodOpacity="0.35"
          />
        </filter>
      </defs>
      <g clipPath={url("tile")}>
        <rect width="824" height="824" fill={url("lime")} />
        <rect width="824" height="824" fill={url("shine")} />
        <g transform={FLIGHT} filter={url("drop")}>
          <g stroke="#fff" strokeOpacity="0.55" strokeWidth="16" strokeLinecap="round">
            <path d="M-470 -150H-560" />
            <path d="M-500 -40H-640" />
            <path d="M-470 70H-570" />
          </g>
          <Ship url={url} />
        </g>
      </g>
      <rect
        x="3"
        y="3"
        width="818"
        height="818"
        rx="182"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.4"
        strokeWidth="6"
      />
    </svg>
  );
}

/** The airship's colours: its envelope, fins and recording light, lit from the top left. */
function ShipPaints({ name }: { name: (part: string) => string }) {
  return (
    <>
      <radialGradient id={name("hull")} cx="0.3" cy="0.22" r="0.95">
        <stop offset="0" stopColor="#4a4c55" />
        <stop offset="0.4" stopColor="#2a2b31" />
        <stop offset="1" stopColor="#121316" />
      </radialGradient>
      <linearGradient id={name("fin")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#34363d" />
        <stop offset="1" stopColor="#16171b" />
      </linearGradient>
      <radialGradient id={name("rec")} cx="0.38" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#ff8a95" />
        <stop offset="0.6" stopColor="#ff3b4e" />
        <stop offset="1" stopColor="#d81f33" />
      </radialGradient>
      <radialGradient id={name("glow")}>
        <stop offset="0" stopColor="#ff4d5e" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ff4d5e" stopOpacity="0" />
      </radialGradient>
    </>
  );
}

/** The airship itself, nose to the left, around its own middle. */
function Ship({ url, lightClassName }: { url: (part: string) => string; lightClassName?: string }) {
  return (
    <>
      {FINS.map((fin) => (
        <path key={fin} d={fin} fill={url("fin")} />
      ))}
      <path d={GONDOLA} fill="#1a1b20" />
      <g className={lightClassName}>
        <circle cx="-40" cy="262" r="62" fill={url("glow")} />
        <circle cx="-40" cy="262" r="21" fill={url("rec")} />
      </g>
      <path d={ENVELOPE} fill={url("hull")} />
      <path
        d="M-420 0C-200 -40 260 -40 540 0"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.07"
        strokeWidth="9"
      />
      <path
        d="M-398 -70C-340 -180 -170 -214 20 -210"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.24"
        strokeWidth="12"
        strokeLinecap="round"
      />
      {EYES.map(({ x, y }) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(12)`}>
          <ellipse rx="58" ry="72" fill="#fff" />
          <circle cx="-18" cy="-28" r="25" fill="#111" />
          <circle cx="-25" cy="-36" r="7.5" fill="#fff" />
        </g>
      ))}
    </>
  );
}

/** The airship on its own, for flying across a page. `lightClassName` can make its light blink. */
export function Airship({
  className,
  lightClassName,
}: {
  className?: string;
  lightClassName?: string;
}) {
  const id = useId().replace(/:/g, "");
  const name = (part: string) => `${id}-${part}`;
  return (
    <svg viewBox="-440 -350 1040 690" className={className} aria-hidden="true">
      <defs>
        <ShipPaints name={name} />
      </defs>
      <Ship url={(part) => `url(#${name(part)})`} lightClassName={lightClassName} />
    </svg>
  );
}

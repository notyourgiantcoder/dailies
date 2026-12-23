"use client";

import { useId } from "react";
import { BLIMP } from "@/lib/blimp";

/** Places the blimp in the middle of the 824-wide tile, in the tile's own units. */
const SCALE = 9.2;
const PLACE = `translate(${412 - 28.4 * SCALE} ${420 - 21.75 * SCALE}) scale(${SCALE})`;

/**
 * The app icon: the blimp on a light tile, lit by a violet glow rising from one corner. Its
 * fins and gondola are ink, its envelope the accent colour, each softly lit from above.
 */
export function Mark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}-${name})`;
  const rim = (name: string, shape: React.ReactNode, opacity: number) => (
    <g clipPath={url(`clip-${name}`)}>
      <g
        fill="none"
        stroke="#fff"
        strokeWidth={1.8}
        strokeOpacity={opacity}
        filter={url("rim-blur")}
      >
        {shape}
      </g>
    </g>
  );
  const fins = <path d={BLIMP.fins} />;
  const body = <path d={BLIMP.body} />;
  const gondola = <rect {...BLIMP.gondola} />;

  return (
    <svg viewBox="0 0 824 824" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`${id}-tile`}>
          <rect width="824" height="824" rx="185" />
        </clipPath>
        <clipPath id={`${id}-clip-fins`}>{fins}</clipPath>
        <clipPath id={`${id}-clip-body`}>{body}</clipPath>
        <clipPath id={`${id}-clip-gondola`}>{gondola}</clipPath>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="120" />
        </filter>
        <filter id={`${id}-rim-blur`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.7" />
        </filter>
        <filter id={`${id}-drop`} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow
            dx="0"
            dy="3.2"
            stdDeviation="3.4"
            floodColor="#3b1fa8"
            floodOpacity="0.32"
          />
        </filter>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#352b4d" />
          <stop offset="1" stopColor="#110d1c" />
        </linearGradient>
        <linearGradient id={`${id}-envelope`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9a7af7" />
          <stop offset="0.55" stopColor="#6b43e0" />
          <stop offset="1" stopColor="#5630c4" />
        </linearGradient>
        <radialGradient id={`${id}-shine`} cx="0.4" cy="0.15" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g clipPath={url("tile")}>
        <rect width="824" height="824" fill="#f4f0ff" />
        <g filter={url("glow")}>
          <ellipse cx="860" cy="880" rx="420" ry="330" fill="#6b43e0" opacity="0.85" />
          <ellipse cx="-20" cy="-20" rx="300" ry="260" fill="#fff" />
          <ellipse cx="20" cy="800" rx="220" ry="200" fill="#d9ccff" />
          <ellipse cx="800" cy="40" rx="200" ry="170" fill="#e4dbff" />
        </g>
      </g>
      <rect
        x="2"
        y="2"
        width="820"
        height="820"
        rx="183"
        fill="none"
        stroke={url("edge")}
        strokeWidth="4"
      />

      <g transform={PLACE} filter={url("drop")}>
        <path d={BLIMP.fins} fill={url("ink")} />
        {rim("fins", fins, 0.2)}
        <path d={BLIMP.body} fill={url("envelope")} />
        <rect width="58" height="32" fill={url("shine")} clipPath={url("clip-body")} />
        {rim("body", body, 0.45)}
        <rect className="mark-dot" {...BLIMP.gondola} fill={url("ink")} />
        {rim("gondola", gondola, 0.2)}
      </g>
    </svg>
  );
}

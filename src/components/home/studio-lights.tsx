/** Two studio lamps throwing beams across the set. Colours follow the backdrop. */
export function StudioLights() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 top-0 h-full overflow-hidden max-md:hidden"
    >
      <Lamp className="left-[max(1.5rem,calc(50%-47rem))]" />
      <Lamp className="right-[max(1.5rem,calc(50%-47rem))] -scale-x-100" />
    </div>
  );
}

function Lamp({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 620 900"
      className={`absolute top-28 w-[34rem] overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id="beam" x1="0" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="var(--floor)" stopOpacity="0.95" />
          <stop offset="1" stopColor="var(--floor)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M88 150 L176 96 L760 700 L330 860 Z" fill="url(#beam)" />
      {/* Arm from the side wall, yoke, barn doors, then the housing on top. */}
      <path
        d="M-900 -8 H78 V64"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path d="M36 128 A46 46 0 0 1 120 60" fill="none" stroke="var(--ink)" strokeWidth="7" />
      <path d="M84 158 L70 200 L112 186 Z M170 100 L214 84 L200 128 Z" fill="var(--ink)" />
      <g transform="rotate(48 88 104)">
        <rect x="26" y="66" width="92" height="76" rx="16" fill="var(--ink)" />
        <rect
          x="112"
          y="58"
          width="18"
          height="92"
          rx="7"
          fill="var(--floor)"
          stroke="var(--ink)"
          strokeWidth="6"
        />
        <path
          d="M46 84 H84 M46 104 H84 M46 124 H84"
          stroke="var(--panel)"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
    </svg>
  );
}

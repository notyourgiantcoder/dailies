/** A camera lens rising behind the demo like a sun, with light spilling around it. */
export function LensBackground() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-panel">
      <div className="absolute inset-x-0 top-0 h-[84rem] bg-[linear-gradient(to_bottom,transparent_8%,var(--haze)_32%,#c9bbfa_62%,var(--haze)_84%,transparent)]" />
      <svg
        viewBox="-700 -700 1400 1400"
        className="lens-open absolute top-[23rem] left-1/2 w-[86rem] -translate-x-1/2 [mask-image:linear-gradient(black_50%,transparent_66%)] sm:top-[19rem]"
      >
        <defs>
          <radialGradient id="glass">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[680, 590, 505, 425].map((radius, index) => (
          <circle
            key={radius}
            r={radius}
            fill="#ffffff"
            fillOpacity={0.1 + index * 0.05}
            stroke="#ffffff"
            strokeOpacity={0.55}
            strokeWidth="2"
          />
        ))}
        <circle r="420" fill="url(#glass)" />
        <circle
          className="lens-turn"
          r="398"
          fill="none"
          stroke="var(--accent)"
          strokeOpacity="0.35"
          strokeWidth="16"
          strokeDasharray="2.5 18.34"
        />
      </svg>
    </div>
  );
}

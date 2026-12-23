import type { CSSProperties } from "react";

export type Leak = { glow: string; edge: string; flare: string; haze: string };

/**
 * Soft colour bleeding in from the edges, the way stray light marks film.
 * `--progress` (0 to 1) slides the leaks as the page scrolls, and the colours
 * fade from one feature's set to the next.
 */
export function LightLeaks({ leak }: { leak: Leak }) {
  const colors = {
    "--glow": leak.glow,
    "--edge": leak.edge,
    "--flare": leak.flare,
    "--mist": leak.haze,
  } as CSSProperties;
  return (
    <div aria-hidden="true" style={colors} className="leaks absolute inset-0 overflow-hidden">
      <span className="leak leak-edge" />
      <span className="leak leak-glow" />
      <span className="leak leak-flare" />
      <span className="leak leak-mist" />
      <span className="grain absolute inset-0" />
    </div>
  );
}

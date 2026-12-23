import type { Box, Boxes } from "@/render/geometry";

/** Soft shapes where the videos will be. They fade once there is something to show. */
export function LoadingBoxes({ boxes, isLoaded }: { boxes: Boxes; isLoaded: boolean }) {
  return (
    <div
      data-loaded={isLoaded}
      className="pointer-events-none absolute inset-0 transition-opacity duration-500 data-[loaded=true]:opacity-0"
    >
      <Shape {...boxes.screen} className="bg-white/45" />
      <Shape {...boxes.camera} className="bg-white/70" />
    </div>
  );
}

function Shape({ x, y, width, height, radius, opacity, className }: Box & { className: string }) {
  if (opacity === 0) return null;
  return (
    <span
      style={{ left: x, top: y, width, height, borderRadius: radius }}
      className={`absolute animate-pulse ${className}`}
    />
  );
}

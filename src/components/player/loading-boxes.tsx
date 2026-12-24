import type { Box, Boxes } from "@/render/geometry";

/** Soft shapes where the videos will be. They fade once there is something to show. */
export function LoadingBoxes({
  boxes,
  isLoaded,
  progress,
  hasFailed,
}: {
  boxes: Boxes;
  isLoaded: boolean;
  /** From 0 to 1, when it's known. */
  progress: number | null;
  hasFailed: boolean;
}) {
  const message = hasFailed
    ? "This video can't be loaded right now"
    : progress !== null && `Opening your video · ${Math.floor(progress * 100)}%`;
  return (
    <div
      data-loaded={isLoaded}
      className="pointer-events-none absolute inset-0 transition-opacity duration-500 data-[loaded=true]:opacity-0"
    >
      <Shape {...boxes.screen} className="bg-white/45" />
      <Shape {...boxes.camera} className="bg-white/70" />
      {message && !isLoaded && (
        <p
          role="status"
          className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold whitespace-nowrap text-ink tabular-nums shadow-sm"
        >
          {message}
        </p>
      )}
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

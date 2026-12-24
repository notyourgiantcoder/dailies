"use client";

import { useEffect, useRef } from "react";

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Runs `draw` every frame while the canvas is on screen, sized to its box at the screen's
 * sharpness. With reduced motion it draws once per size and stops.
 */
function useCanvas(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  setup: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  draw: (context: CanvasRenderingContext2D, seconds: number, dt: number, isSeen: boolean) => void,
) {
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const still = isStill();
    let frame = 0;
    let isVisible = false;
    let last = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw(context, (now - start) / 1000, dt, isVisible);
      if (!still && isVisible) frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      const box = element.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      element.width = Math.max(1, Math.round(box.width * ratio));
      element.height = Math.max(1, Math.round(box.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      setup(context, box.width, box.height);
      draw(context, (performance.now() - start) / 1000, 0, isVisible);
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(element);
    // Lettering is measured, so it's done again once the page's own fonts have arrived.
    void document.fonts?.ready.then(resize);
    const seen = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      last = 0;
      if (isVisible && !still) frame = requestAnimationFrame(tick);
    });
    seen.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
    };
    // `setup` and `draw` read only refs, so the loop is set up once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

type Flake = { x: number; y: number; r: number; fall: number; sway: number; phase: number };

/** Snow drifting down over the dusk and the night, a few flakes soft as if out of focus. */
export function Snowfall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flakes = useRef<Flake[]>([]);
  const size = useRef({ width: 0, height: 0 });

  useCanvas(
    canvas,
    (_, width, height) => {
      size.current = { width, height };
      const count = Math.min(150, Math.round((width * height) / 12_000));
      flakes.current = Array.from({ length: count }, () => {
        const r = 0.6 + Math.random() ** 2 * 2.6;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          fall: 10 + r * 9 + Math.random() * 8,
          sway: 6 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
        };
      });
    },
    (context, seconds, dt) => {
      const { width, height } = size.current;
      context.clearRect(0, 0, width, height);
      for (const flake of flakes.current) {
        flake.y += flake.fall * dt;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        const x = flake.x + Math.sin(seconds * 0.6 + flake.phase) * flake.sway;
        // Lighter higher up, where the sky is still pale, so they don't vanish into it.
        const alpha = 0.35 + 0.55 * Math.min(1, flake.y / (height * 0.45));
        if (flake.r > 2.3) {
          const soft = context.createRadialGradient(x, flake.y, 0, x, flake.y, flake.r * 2.2);
          soft.addColorStop(0, `rgb(255 255 255 / ${alpha * 0.55})`);
          soft.addColorStop(1, "rgb(255 255 255 / 0)");
          context.fillStyle = soft;
          context.beginPath();
          context.arc(x, flake.y, flake.r * 2.2, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillStyle = `rgb(255 255 255 / ${alpha})`;
          context.beginPath();
          context.arc(x, flake.y, flake.r, 0, Math.PI * 2);
          context.fill();
        }
      }
    },
  );

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 size-full"
    />
  );
}

/** A dot of the name: where it sits, how bright it rests, and when it first appears. */
type Dot = { x: number; y: number; light: number; size: number; at: number; phase: number };

const LIME = [184, 234, 92];
const REACH = 190;

/**
 * A name spelled in a grid of dots, lit along the tops of its letters and cut off by the bottom
 * of the page. The dots come up row by row when it scrolls into view, twinkle a little, and
 * glow lime around the pointer.
 */
export function DotWordmark({ text }: { text: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);
  const size = useRef({ width: 0, height: 0, gap: 8 });
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const shownAt = useRef<number | null>(null);

  useCanvas(
    canvas,
    (context, width) => {
      const gap = Math.max(5, Math.min(9, width / 180));
      const columns = Math.floor(width / gap);
      // While the page is being laid out the canvas can briefly have no width.
      if (columns < 1) return;
      // Spell it small, one pixel per dot, then read which pixels are ink.
      const sample = document.createElement("canvas");
      const ink = sample.getContext("2d", { willReadFrequently: true })!;
      const font = (px: number) => `800 ${px}px "Anybody Variable", system-ui, sans-serif`;
      ink.font = font(100);
      const fontPx = (100 * columns * 0.94) / ink.measureText(text).width;
      ink.font = font(fontPx);
      const metrics = ink.measureText(text);
      const ascent = metrics.actualBoundingBoxAscent;
      // About an eighth of the letters falls below the bottom edge.
      const rows = Math.ceil(ascent * 0.9 + 2);
      sample.width = columns;
      sample.height = rows;
      // Resizing the sample cleared its settings, so the font goes on again.
      ink.font = font(fontPx);
      ink.fillStyle = "#000";
      ink.textBaseline = "alphabetic";
      ink.fillText(text, (columns - metrics.width) / 2, ascent + 2);
      const pixels = ink.getImageData(0, 0, columns, rows).data;
      const isInk = (column: number, row: number) =>
        row >= 0 && pixels[(row * columns + column) * 4 + 3] > 110;

      const height = rows * gap;
      size.current = { width, height, gap };
      if (canvas.current) canvas.current.style.height = `${height}px`;
      const next: Dot[] = [];
      const offset = (width - columns * gap) / 2 + gap / 2;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          if (!isInk(column, row)) continue;
          const top = !isInk(column, row - 1);
          const nearTop = !top && !isInk(column, row - 2);
          next.push({
            x: offset + column * gap,
            y: gap / 2 + row * gap,
            light: top ? 0.95 : nearTop ? 0.5 : 0.17,
            size: top ? 0.26 : 0.21,
            at: (row / rows) * 0.7 + Math.random() * 0.45,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
      dots.current = next;
      context.canvas.dataset.dots = String(next.length);
    },
    (context, seconds, _, isSeen) => {
      const { width, height, gap } = size.current;
      if (shownAt.current === null && isSeen) shownAt.current = seconds;
      const since = isStill() ? 99 : shownAt.current === null ? -1 : seconds - shownAt.current;
      const at = pointer.current;
      context.clearRect(0, 0, width, height);
      for (const dot of dots.current) {
        const appear = Math.min(1, Math.max(0, (since - dot.at) / 0.35));
        if (appear === 0) continue;
        let alpha = dot.light * (0.82 + 0.18 * Math.sin(seconds * 1.4 + dot.phase)) * appear;
        let glow = 0;
        if (at) {
          const distance = Math.hypot(dot.x - at.x, dot.y - at.y);
          if (distance < REACH) glow = (1 - distance / REACH) ** 2;
        }
        alpha = Math.min(1, alpha + glow * 0.9);
        const [r, g, b] = LIME.map((channel) => Math.round(255 + (channel - 255) * glow));
        context.fillStyle = `rgb(${r} ${g} ${b} / ${alpha})`;
        context.beginPath();
        context.arc(dot.x, dot.y, gap * (dot.size + glow * 0.12), 0, Math.PI * 2);
        context.fill();
      }
    },
  );

  // Redraws often enough on its own; this only says where the pointer is.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const leave = () => (pointer.current = null);
    const area = element.parentElement ?? element;
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    return () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="relative mt-10 px-[max(1rem,3vw)]">
      <canvas ref={canvas} className="block w-full" />
    </div>
  );
}

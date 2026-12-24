"use client";

import { useEffect, useRef } from "react";
import { BLIMP } from "@/lib/blimp";

/**
 * Blimps crossing the sky, slowest and palest furthest away. `at` is how far along its crossing
 * each one starts, so the sky is already busy when the page opens.
 */
const FLEET = [
  { top: 5, width: 54, seconds: 210, at: 0.62, depth: 0.4 },
  { top: 13, width: 92, seconds: 150, at: 0.12, depth: 0.62 },
  { top: 24, width: 62, seconds: 190, at: 0.86, depth: 0.4 },
  { top: 34, width: 150, seconds: 110, at: 0.38, depth: 0.62 },
  { top: 48, width: 76, seconds: 180, at: 0.04, depth: 0.4 },
  { top: 57, width: 210, seconds: 84, at: 0.74, depth: 0.88 },
  { top: 70, width: 120, seconds: 125, at: 0.5, depth: 0.62 },
  { top: 80, width: 250, seconds: 96, at: 0.2, depth: 0.88 },
];

/** The only colours the sky is allowed, darkest first. The last one is the card underneath. */
const INKS = ["#1c1d22", "#4a4c55", "#d9efb2", "#eef6df", "#fafaf8"].map((hex) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return { r, g, b, light: 0.2126 * r + 0.7152 * g + 0.0722 * b };
});

/** An 8×8 Bayer matrix: the order in which dots switch on as a shade gets lighter. */
const BAYER = (() => {
  let grid = [0];
  let size = 1;
  while (size < 8) {
    const next = new Array<number>(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const value = grid[y * size + x] * 4;
        next[y * 2 * size + x] = value;
        next[y * 2 * size + x + size] = value + 2;
        next[(y + size) * 2 * size + x] = value + 3;
        next[(y + size) * 2 * size + x + size] = value + 1;
      }
    }
    grid = next;
    size *= 2;
  }
  return Float32Array.from(grid, (value) => (value + 0.5) / 64);
})();

/** Each dot is this many CSS pixels across. */
const DOT = 2;
const FRAME_MS = 1000 / 24;

/** The fixed part of the sky: a pale morning with a breath of lime, soft clouds and a glow behind the words. */
function paintSky(context: CanvasRenderingContext2D, width: number, height: number) {
  const dusk = context.createLinearGradient(0, 0, 0, height);
  const stops: [number, string][] = [
    [0, "#dcefc0"],
    [0.3, "#e6f3d0"],
    [0.58, "#eff7e2"],
    [0.78, "#f5f9ee"],
    [0.94, "#fafaf8"],
  ];
  for (const [at, colour] of stops) dusk.addColorStop(at, colour);
  context.fillStyle = dusk;
  context.fillRect(0, 0, width, height);
  const clouds: [number, number, number, number, number][] = [
    [0.5, 0.66, 0.8, 0.4, 0.6],
    [0.5, 0.4, 0.34, 0.26, 0.5],
    [0.14, 0.24, 0.26, 0.09, 0.55],
    [0.86, 0.16, 0.22, 0.08, 0.5],
    [0.76, 0.46, 0.3, 0.1, 0.4],
    [0.22, 0.54, 0.28, 0.09, 0.35],
  ];
  for (const [x, y, across, down, strength] of clouds) {
    context.save();
    context.translate(x * width, y * height);
    context.scale(across * width, down * height);
    const cloud = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    cloud.addColorStop(0, `rgb(255 255 255 / ${strength})`);
    cloud.addColorStop(1, "rgb(255 255 255 / 0)");
    context.fillStyle = cloud;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
}

/** How much of a blimp shows at a point: faint behind the words in the middle, clear at the edges. */
function haze(x: number, y: number) {
  const distance = Math.hypot((x - 0.5) / 0.31, (y - 0.41) / 0.38);
  if (distance < 0.45) return 0.08;
  if (distance < 0.75) return 0.08 + ((distance - 0.45) / 0.3) * 0.52;
  return Math.min(1, 0.6 + ((distance - 0.75) / 0.25) * 0.4);
}

function paintBlimp(
  context: CanvasRenderingContext2D,
  shapes: { fins: Path2D; body: Path2D },
  size: number,
  alpha: number,
) {
  const scale = size / 58;
  context.globalAlpha = alpha;
  context.scale(scale, scale);
  context.fillStyle = "#2a2c33";
  context.fill(shapes.fins);
  const envelope = context.createLinearGradient(0, 0, 0, 32);
  envelope.addColorStop(0, "#4a4c55");
  envelope.addColorStop(0.55, "#26272d");
  envelope.addColorStop(1, "#141519");
  context.fillStyle = envelope;
  context.fill(shapes.body);
  const { x, y, width, height, rx } = BLIMP.gondola;
  context.fillStyle = "#2a2c33";
  context.beginPath();
  context.roundRect(x, y, width, height, rx);
  context.fill();
}

/** Turns every pixel into one of the sky's inks, with dots standing in for the shades between. */
function dither(image: ImageData) {
  const { data, width } = image;
  const last = INKS.length - 1;
  for (let index = 0, pixel = 0; index < data.length; index += 4, pixel++) {
    const light = 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
    let step = 0;
    while (step < last - 1 && light > INKS[step + 1].light) step++;
    const low = INKS[step];
    const high = INKS[step + 1];
    const share = (light - low.light) / (high.light - low.light);
    const x = pixel % width;
    const y = (pixel / width) | 0;
    const ink = share > BAYER[(y & 7) * 8 + (x & 7)] ? high : low;
    data[index] = ink.r;
    data[index + 1] = ink.g;
    data[index + 2] = ink.b;
    data[index + 3] = 255;
  }
}

/** The hero's sky: a dithered pale morning with the fleet drifting left to right. */
export function Sky() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const screen = canvas.current;
    const context = screen?.getContext("2d", { willReadFrequently: true });
    const backdrop = document.createElement("canvas");
    const backdropContext = backdrop.getContext("2d");
    if (!screen || !context || !backdropContext) return;
    const shapes = { fins: new Path2D(BLIMP.fins), body: new Path2D(BLIMP.body) };
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let isVisible = true;

    const draw = (now: number) => {
      const seconds = isStill ? 0 : (now - start) / 1000;
      const cssWidth = width * DOT;
      const scale = cssWidth < 640 ? 0.5 : cssWidth < 1024 ? 0.75 : 1;
      context.globalAlpha = 1;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(backdrop, 0, 0);
      const fleetHeight = height * 0.82;
      for (const [index, blimp] of FLEET.entries()) {
        const size = (blimp.width * scale) / DOT;
        const along = (blimp.at + seconds / blimp.seconds) % 1;
        const x = along * (width + size) - size;
        const bob = Math.sin((seconds / (5 + (index % 4) * 1.5)) * Math.PI);
        const y = (blimp.top / 100) * fleetHeight + (bob * 3.5) / DOT;
        const alpha = blimp.depth * haze((x + size / 2) / width, (y + size / 2) / fleetHeight);
        context.setTransform(1, 0, 0, 1, x, y);
        context.rotate((bob * 0.7 * Math.PI) / 180);
        paintBlimp(context, shapes, size, alpha);
      }
      context.globalAlpha = 1;
      context.setTransform(1, 0, 0, 1, 0, 0);
      const ground = context.createLinearGradient(0, height * 0.6, 0, height * 0.94);
      ground.addColorStop(0, "rgb(250 250 248 / 0)");
      ground.addColorStop(1, "#fafaf8");
      context.fillStyle = ground;
      context.fillRect(0, height * 0.6, width, height * 0.4);
      const image = context.getImageData(0, 0, width, height);
      dither(image);
      context.putImageData(image, 0, 0);
    };

    const resize = () => {
      const box = screen.getBoundingClientRect();
      width = Math.max(1, Math.round(box.width / DOT));
      height = Math.max(1, Math.round(box.height / DOT));
      screen.width = backdrop.width = width;
      screen.height = backdrop.height = height;
      paintSky(backdropContext, width, height);
      draw(performance.now());
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!isVisible || now - last < FRAME_MS) return;
      last = now;
      draw(now);
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(screen);
    const sight = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    sight.observe(screen);
    resize();
    screen.dataset.ready = "";
    if (!isStill) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
    };
  }, []);

  return (
    <div aria-hidden="true" className="sky">
      <canvas ref={canvas} className="sky-canvas" />
    </div>
  );
}

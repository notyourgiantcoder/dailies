"use client";

import { useEffect, useRef } from "react";
import type { Background } from "@/lib/edit";
import { paintBackground, type Picture } from "@/render/background";

const WIDTH = 320;

/** A small painting of a background, made by the same code as the real one. */
export function BackgroundSwatch({
  background,
  picture,
  ratio = 16 / 10,
  className = "",
}: {
  background: Background;
  picture?: Picture;
  ratio?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const height = Math.round(WIDTH / ratio);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintBackground(ctx, background, { width: WIDTH, height }, 0, picture);
  }, [background, picture, height]);
  return (
    <canvas
      ref={canvas}
      width={WIDTH}
      height={height}
      aria-hidden="true"
      className={`block size-full object-cover ${className}`}
    />
  );
}

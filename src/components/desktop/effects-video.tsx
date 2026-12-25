"use client";

import { useEffect, useRef, useState } from "react";
import type { CameraEffects } from "@/lib/edit";
import type { Picture } from "@/render/background";
import { createCameraPainter, effectsNeedPerson } from "@/render/camera-effects";
import { coverCrop } from "@/render/geometry";
import { createPersonSegmenter, type PersonSegmenter } from "@/render/segment";

/** Plenty for a small bubble, and leaves the processor for the recording. */
const MIN_FRAME_MS = 45;
const MOST_PIXELS = 480;

/** Your live camera with its effects, drawn exactly as the video will draw them. */
export function EffectsVideo({ stream, effects }: { stream: MediaStream; effects: CameraEffects }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paint] = useState(createCameraPainter);
  const [segmenter, setSegmenter] = useState<PersonSegmenter | null>(null);

  const needsPerson = effectsNeedPerson(effects);
  useEffect(() => {
    if (!needsPerson) return;
    let made: PersonSegmenter | null = null;
    let isGone = false;
    createPersonSegmenter().then(
      (next) => {
        if (isGone) return next.close();
        made = next;
        setSegmenter(next);
      },
      // Without it a changed room stays blurred over, never shown.
      () => undefined,
    );
    return () => {
      isGone = true;
      setSegmenter(null);
      made?.close();
    };
  }, [needsPerson]);

  useEffect(() => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    let request = 0;
    let lastAt = 0;

    const draw = (now: number) => {
      request = video.requestVideoFrameCallback(draw);
      const target = canvas.current;
      const ctx = target?.getContext("2d");
      if (!target || !ctx || !video.videoWidth || now - lastAt < MIN_FRAME_MS) return;
      lastAt = now;
      const side = Math.min(MOST_PIXELS, Math.round(target.clientWidth * devicePixelRatio)) || 1;
      if (target.width !== side) target.width = target.height = side;

      const camera: Picture = {
        image: video,
        width: video.videoWidth,
        height: video.videoHeight,
      };
      const crop = coverCrop(camera.width / camera.height, 1);
      const [width, height] = [side / crop.width, side / crop.height];
      const painted = paint({
        camera,
        mask: needsPerson ? segmenter?.maskOf(video, camera.width, camera.height) : undefined,
        width: side,
        height: side,
        effects,
        draw: (own, { image }, scale) => {
          own.save();
          own.scale(scale, scale);
          own.drawImage(image, -crop.x * width, -crop.y * height, width, height);
          own.restore();
        },
      });
      ctx.drawImage(painted, 0, 0);
    };
    request = video.requestVideoFrameCallback(draw);
    return () => {
      video.cancelVideoFrameCallback(request);
      video.srcObject = null;
    };
  }, [stream, effects, needsPerson, segmenter, paint]);

  return <canvas ref={canvas} aria-label="Your camera" className="size-full" />;
}

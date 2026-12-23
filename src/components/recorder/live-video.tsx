"use client";

import type { ComponentProps } from "react";

/** A muted video element playing a live stream. */
export function LiveVideo({
  stream,
  ...props
}: Omit<ComponentProps<"video">, "ref"> & { stream: MediaStream }) {
  return (
    <video
      ref={(video) => {
        if (video && video.srcObject !== stream) video.srcObject = stream;
      }}
      autoPlay
      muted
      playsInline
      {...props}
    />
  );
}

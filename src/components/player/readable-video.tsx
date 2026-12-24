"use client";

import { type ComponentProps, useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * A video whose pixels the page may read, which telling a person apart from their room needs.
 * Videos live at the storage's own address, so the browser has to ask it first. Storage that
 * doesn't allow it still plays, without that.
 */
export function ReadableVideo({ ref, onError, ...props }: ComponentProps<"video">) {
  const video = useRef<HTMLVideoElement>(null);
  const [isAllowed, setIsAllowed] = useState(true);
  useImperativeHandle(ref, () => video.current!, []);
  // It may have failed before the page woke up, and that event isn't sent again.
  useEffect(() => {
    if (!video.current?.error) return;
    const timer = setTimeout(() => setIsAllowed(false));
    return () => clearTimeout(timer);
  }, []);
  // Browsers don't try again by themselves once it stops asking.
  useEffect(() => {
    if (!isAllowed) video.current?.load();
  }, [isAllowed]);
  return (
    <video
      {...props}
      ref={video}
      crossOrigin={isAllowed ? "anonymous" : undefined}
      onError={(event) => {
        if (isAllowed) setIsAllowed(false);
        else onError?.(event);
      }}
    />
  );
}

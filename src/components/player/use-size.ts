"use client";

import { type RefObject, useEffect, useState } from "react";
import type { Size } from "@/render/geometry";

/** An element's size on the page, kept up to date. Null until it is measured. */
export function useSize(element: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    if (!element.current) return;
    const observer = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        if (width > 0 && height > 0) setSize({ width, height });
      },
    );
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

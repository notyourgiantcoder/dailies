"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/format";

const neverChanges = () => () => {};

/** The day it was where the reader is. The server doesn't know that, so it starts with UTC. */
export function LocalDate({ iso, className }: { iso: string; className?: string }) {
  const text = useSyncExternalStore(
    neverChanges,
    () => formatDate(iso),
    () => formatDate(iso, "UTC"),
  );
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/format";

const neverChanges = () => () => {};
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3h ago", "2d ago": short, as beside a name. */
export function timeAgo(iso: string, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  for (const [unit, size] of UNITS) {
    if (seconds >= size) {
      const count = Math.floor(seconds / size);
      return `${count}${{ year: "y", month: "mo", week: "w", day: "d", hour: "h", minute: "m" }[unit as string]} ago`;
    }
  }
  return "just now";
}

/** How long ago, in the reader's own clock. The server doesn't know the time it'll be read. */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const text = useSyncExternalStore(
    neverChanges,
    () => timeAgo(iso),
    () => formatDate(iso, "UTC"),
  );
  return (
    <time dateTime={iso} title={formatDate(iso)} className={className}>
      {text}
    </time>
  );
}

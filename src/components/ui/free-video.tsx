"use client";

import { Clock } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

type Length = "long" | "short";

function formatDay(iso: string, length: Length, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: length,
    day: "numeric",
    month: length,
    timeZone,
  }).format(new Date(iso));
}

/** The reader's own day. The server doesn't know where they are, so it starts with UTC. */
export function useDay(iso: string, length: Length = "long") {
  return useSyncExternalStore(
    neverChanges,
    () => formatDay(iso, length),
    () => formatDay(iso, length, "UTC"),
  );
}

const link = "font-semibold text-accent-strong underline underline-offset-2";

/** On a free video's own page, for its owner: when it goes, and how to keep it. */
export function FreeVideoBanner({ expiresAt }: { expiresAt: string }) {
  const day = useDay(expiresAt);
  return (
    <div className="mb-4 flex gap-3 rounded-2xl border border-accent/15 bg-accent/[0.07] px-4 py-3 text-sm leading-relaxed">
      <Clock className="mt-0.5 size-4 shrink-0 text-accent-strong" />
      <p className="text-ink/85">
        <span className="font-semibold text-ink">
          We&apos;re keeping this one for you until {day}.
        </span>{" "}
        After that it&apos;s tidied away to make room for others. To keep it for good,{" "}
        <Link href="/settings/storage" className={link}>
          connect Google Drive or a storage bucket
        </Link>{" "}
        here or in the{" "}
        <Link href="/#desktop" className={link}>
          Blimp app
        </Link>
        , and it&apos;ll move there on its own, link and all.
      </p>
    </div>
  );
}

/** A small reminder on a free video's library card. */
export function FreeVideoPill({ expiresAt }: { expiresAt: string }) {
  const day = useDay(expiresAt, "short");
  return (
    <span
      title="Connect your storage to keep it for good. It'll move there on its own."
      className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm [&_svg]:size-3.5"
    >
      <Clock /> Free until {day}
    </span>
  );
}

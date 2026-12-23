import Link from "next/link";
import type { ReactNode } from "react";
import { type BackdropId, backdropProps } from "@/lib/backdrops";

/** Every page is a room lit by one backdrop, with the same bar along the top. */
export function Room({
  backdrop,
  actions,
  children,
}: {
  backdrop: BackdropId;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div {...backdropProps(backdrop)} className="relative isolate flex min-h-dvh flex-col text-ink">
      <div className="set fixed inset-0 -z-10" />
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-7">
        <Link href="/" className="display rounded-sm text-xl">
          Dailies
        </Link>
        <nav className="flex items-center gap-1.5 sm:gap-2">{actions}</nav>
      </header>
      {children}
    </div>
  );
}

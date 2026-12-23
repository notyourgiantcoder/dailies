import Link from "next/link";
import type { ReactNode } from "react";
import { type BackdropId, backdropProps } from "@/lib/backdrops";
import { Mark } from "./mark";

/** Every page is a room lit by one backdrop, with the same bar along the top. */
export function Room({
  backdrop,
  actions,
  background = <div className="set fixed inset-0 -z-10" />,
  children,
}: {
  backdrop: BackdropId;
  background?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div {...backdropProps(backdrop)} className="relative isolate flex min-h-dvh flex-col text-ink">
      {background}
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-7">
        <Link href="/" className="display flex items-center gap-2.5 rounded-sm text-lg">
          <Mark className="size-8" />
          Dailies
        </Link>
        <nav className="flex items-center gap-1.5 sm:gap-2">{actions}</nav>
      </header>
      {children}
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Mark } from "./mark";

/** The frame every page shares: one background and one bar along the top. */
export function Room({
  actions,
  background = <div className="room fixed inset-0 -z-10" />,
  hideBarOnPhones = false,
  children,
}: {
  background?: ReactNode;
  actions?: ReactNode;
  /** Makes way for the recording notch, which needs the whole width. */
  hideBarOnPhones?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col text-ink">
      {background}
      <header
        className={`flex items-center justify-between gap-4 px-4 py-4 sm:px-7 ${hideBarOnPhones ? "max-sm:invisible" : ""}`}
      >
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

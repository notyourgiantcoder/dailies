import Link from "next/link";
import type { ReactNode } from "react";
import { AccountButton } from "./account-button";
import { Mark } from "./mark";

/** The frame every page shares: one background and one bar along the top. */
export function Room({
  actions,
  background = <div className="room fixed inset-0 -z-10" />,
  hideBarOnPhones = false,
  hasIntro = false,
  showAccount = true,
  children,
}: {
  /** The sign-in button or the person's menu, at the end of the bar. */
  showAccount?: boolean;
  background?: ReactNode;
  actions?: ReactNode;
  /** Makes way for the recording notch, which needs the whole width. */
  hideBarOnPhones?: boolean;
  /** The logo starts in the middle of the screen, then takes its place. */
  hasIntro?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col text-ink">
      {background}
      <header
        className={`flex items-center justify-between gap-4 px-4 py-4 sm:px-7 ${hideBarOnPhones ? "max-sm:invisible" : ""}`}
      >
        <Link href="/" className="display flex items-center gap-2.5 rounded-sm text-lg">
          <Mark className={`size-10 ${hasIntro ? "mark-intro" : ""}`} />
          <span className={hasIntro ? "intro-late" : ""}>Blimp</span>
        </Link>
        <nav className={`flex items-center gap-1.5 sm:gap-2 ${hasIntro ? "intro-late" : ""}`}>
          {actions}
          {showAccount && <AccountButton />}
        </nav>
      </header>
      {children}
    </div>
  );
}

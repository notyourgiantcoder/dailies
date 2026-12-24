"use client";

import {
  ArrowLeft,
  Bot,
  Building2,
  HardDrive,
  MessageCircleWarning,
  Monitor,
  SlidersHorizontal,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { useDesktop } from "@/lib/desktop";

/** Settings: a list of sections down the side, and the chosen one beside it. */

type Item = { href: string; label: string; icon: ReactNode; keepsTeam?: boolean };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Account",
    items: [
      { href: "/settings/profile", label: "Profile", icon: <UserRound /> },
      { href: "/settings/preferences", label: "Preferences", icon: <SlidersHorizontal /> },
      { href: "/settings/storage", label: "Storage", icon: <HardDrive /> },
      { href: "/settings/agents", label: "AI agents", icon: <Bot /> },
    ],
  },
  {
    title: "Workspace",
    items: [
      { href: "/settings/workspace", label: "General", icon: <Building2 />, keepsTeam: true },
      { href: "/settings/members", label: "Members", icon: <Users />, keepsTeam: true },
    ],
  },
];

const ROW =
  "flex h-11 items-center gap-3 whitespace-nowrap rounded-xl px-3 text-[0.9375rem] font-medium text-ink/85 transition-colors hover:bg-hover hover:text-ink aria-[current=page]:bg-accent/10 aria-[current=page]:text-accent-strong [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:text-soft aria-[current=page]:[&_svg]:text-accent max-lg:h-9 max-lg:shrink-0";

export function SettingsFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const team = useSearchParams().get("team");
  const desktop = useDesktop();
  const nav = useRef<HTMLElement>(null);

  // On a phone the sections are a row that scrolls sideways; keep the open one in view.
  useEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav.current || !current) return;
    nav.current.scrollLeft =
      current.offsetLeft - (nav.current.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="relative isolate flex min-h-dvh text-ink max-lg:flex-col">
      <div className="calm fixed inset-0 -z-10" />
      <aside className="flex shrink-0 flex-col border-line bg-panel/75 backdrop-blur-md max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:w-72 lg:border-r">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3 lg:pb-5">
          <Link
            href="/library"
            aria-label="Back to your videos"
            title="Back to your videos"
            className="grid size-10 place-items-center rounded-xl border border-line bg-panel transition-colors hover:bg-hover [&_svg]:size-[1.125rem]"
          >
            <ArrowLeft />
          </Link>
          <span className="text-lg font-semibold">Settings</span>
        </div>
        <nav
          ref={nav}
          aria-label="Settings"
          className="scroll-slim flex-1 px-3 pb-4 max-lg:flex max-lg:gap-1 max-lg:overflow-x-auto max-lg:pb-3 lg:overflow-y-auto"
        >
          {GROUPS.map(({ title, items }) => (
            <div key={title} className="max-lg:contents lg:mb-5">
              <p className="px-3 pb-1.5 text-sm font-medium text-soft max-lg:hidden">{title}</p>
              {items.map(({ href, label, icon, keepsTeam }) => (
                <Link
                  key={href}
                  href={keepsTeam && team ? `${href}?team=${team}` : href}
                  aria-current={pathname === href ? "page" : undefined}
                  className={ROW}
                >
                  {icon}
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div className="max-lg:contents">
            <p className="px-3 pb-1.5 text-sm font-medium text-soft max-lg:hidden">Other</p>
            {!desktop && (
              <Link href="/#desktop" className={ROW}>
                <Monitor />
                Desktop app
              </Link>
            )}
            <a
              href="https://github.com/notyourgiantcoder/dailies/issues/new"
              target="_blank"
              rel="noreferrer"
              className={ROW}
            >
              <MessageCircleWarning />
              Report a problem
            </a>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-8 pb-20 sm:px-8 lg:pt-14">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>
    </div>
  );
}

/** The top of each section: what it is, a line on what it's for, and anything that goes with it. */
export function SettingsHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1 basis-80">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-[58ch] text-soft">{description}</p>
      </div>
      {children}
    </header>
  );
}

/** One group of settings, in a white card. */
export function SettingsCard({
  title,
  description,
  children,
  className = "",
}: {
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`mat mt-6 p-5 sm:p-6 ${className}`}>
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {description && <p className="mt-1 text-sm text-soft">{description}</p>}
      <div className={title || description ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export const FIELD =
  "h-10 w-full rounded-xl border border-line bg-panel px-3 text-[0.9375rem] placeholder:text-soft outline-none transition-colors focus-visible:border-accent read-only:bg-hover read-only:text-soft";

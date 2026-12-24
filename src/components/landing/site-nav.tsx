"use client";

import { useAuth } from "@clerk/nextjs";
import {
  Aperture,
  Bot,
  Bug,
  ChevronDown,
  CircleHelp,
  Clapperboard,
  Download,
  Globe,
  HardDrive,
  Menu as MenuIcon,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useRef, useState, useSyncExternalStore } from "react";
import { AccountButton } from "@/components/ui/account-button";
import { Mark } from "@/components/ui/mark";
import { REPO_URL } from "@/lib/project";
import { GitHubMark } from "./desktop-section";
import { useDownload } from "./platforms";

type Item = { href: string; title: string; text: string; icon: ReactNode };

const PRODUCT: Item[] = [
  {
    href: "#features",
    title: "Instant mode",
    text: "Stop, and the link is already copied",
    icon: <Zap />,
  },
  {
    href: "#features",
    title: "Studio mode",
    text: "Polish the take before anyone sees it",
    icon: <Clapperboard />,
  },
  {
    href: "#features",
    title: "Screenshots",
    text: "Snap it, then draw, highlight and blur",
    icon: <Aperture />,
  },
  {
    href: "/record",
    title: "Record in your browser",
    text: "No download: screen, camera and Studio",
    icon: <Globe />,
  },
  {
    href: "#desktop",
    title: "Download the app",
    text: "For Windows, macOS and Linux",
    icon: <Download />,
  },
  {
    href: "#desktop",
    title: "Set up with an agent",
    text: "One prompt for Claude Code, Cursor or Codex",
    icon: <Bot />,
  },
  {
    href: "/settings/storage",
    title: "Your own storage",
    text: "Keep videos in your Google Drive or a bucket",
    icon: <HardDrive />,
  },
  {
    href: REPO_URL,
    title: "Open source",
    text: "Read the code, or run it yourself",
    icon: <GitHubMark />,
  },
];

const HELP: Item[] = [
  {
    href: "#questions",
    title: "Questions",
    text: "What people ask before they record",
    icon: <CircleHelp />,
  },
  {
    href: `${REPO_URL}/issues`,
    title: "Report a problem",
    text: "Tell us on GitHub what went wrong",
    icon: <Bug />,
  },
  {
    href: `${REPO_URL}/releases`,
    title: "What's new",
    text: "Every release, and what changed in it",
    icon: <Sparkles />,
  },
];

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#desktop", label: "Desktop app" },
];

const LINK =
  "inline-flex h-10 items-center gap-1 rounded-[10px] px-3 text-[0.9375rem] font-medium text-ink/85 transition-colors hover:bg-ink/[0.05] hover:text-ink";

function onScroll(update: () => void) {
  window.addEventListener("scroll", update, { passive: true });
  return () => window.removeEventListener("scroll", update);
}

/** A menu item: an icon, a name and one line about it. */
function MenuItem({ item, onPick }: { item: Item; onPick: () => void }) {
  return (
    <a
      href={item.href}
      onClick={onPick}
      className="group/item flex gap-3 rounded-xl p-3 transition-colors hover:bg-accent/[0.06]"
    >
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-accent [&_svg]:size-[1.0625rem]">
        {item.icon}
      </span>
      <span>
        <span className="block text-[0.9375rem] font-medium">{item.title}</span>
        <span className="mt-0.5 block text-[0.8125rem] leading-snug text-soft">{item.text}</span>
      </span>
    </a>
  );
}

/** A heading in the bar that opens its list on hover, on click, or from the keyboard. */
function Menu({ label, items, wide = false }: { label: string; items: Item[]; wide?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const closing = useRef<number>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const open = () => {
    window.clearTimeout(closing.current);
    setIsOpen(true);
  };
  const close = () => {
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => setIsOpen(false), 140);
  };

  return (
    <div
      className="relative"
      onPointerEnter={(event) => event.pointerType === "mouse" && open()}
      onPointerLeave={(event) => event.pointerType === "mouse" && close()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isOpen) return;
        setIsOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        className={`${LINK} ${isOpen ? "bg-ink/[0.05] text-ink" : ""}`}
      >
        {label}
        <ChevronDown
          className={`size-4 opacity-70 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 pt-2">
          <div
            className={`menu-panel grid gap-0.5 rounded-[18px] bg-white p-2.5 ${wide ? "w-[36rem] grid-cols-2" : "w-[19rem]"}`}
          >
            {items.map((item) => (
              <MenuItem key={item.title} item={item} onPick={() => setIsOpen(false)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Sign in and sign up, or the way back to your videos once you're in. */
function Account() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <span className="w-36" />;
  if (isSignedIn) {
    return (
      <>
        <Link href="/library" className={LINK}>
          Library
        </Link>
        <AccountButton />
      </>
    );
  }
  return (
    <>
      <Link href="/sign-in" className={LINK}>
        Sign in
      </Link>
      <Link
        href="/sign-up"
        className="inline-flex h-[2.625rem] items-center rounded-[10px] bg-white px-4 text-[0.9375rem] font-medium ring-1 ring-ink/80 transition-colors ring-inset hover:bg-[#f6f3ff]"
      >
        Sign up
      </Link>
    </>
  );
}

/**
 * The bar along the top of the home page. It sits flat above the sky, then lifts into a frosted
 * island once you scroll, with the same menus and buttons.
 */
export function SiteNav() {
  const isIsland = useSyncExternalStore(
    onScroll,
    () => window.scrollY > 16,
    () => false,
  );
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const download = useDownload();

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div
        className={`site-nav pointer-events-auto mx-auto ${isIsland || isSheetOpen ? "is-island" : ""}`}
      >
        <div className="flex h-(--nav-height) items-center justify-between gap-4 px-4 sm:px-5 lg:px-8">
          <div className="flex items-center gap-2 xl:gap-6">
            <Link
              href="/"
              className="display mr-2 flex shrink-0 items-center gap-2.5 rounded-sm text-lg"
            >
              <Mark className="mark-intro size-9" />
              <span className="intro-late">Blimp</span>
            </Link>
            <nav aria-label="Main" className="intro-late hidden items-center gap-0.5 lg:flex">
              <Menu label="Product" items={PRODUCT} wide />
              {LINKS.map(({ href, label }) => (
                <a key={href} href={href} className={LINK}>
                  {label}
                </a>
              ))}
              <Menu label="Help" items={HELP} />
            </nav>
          </div>

          <div className="intro-late flex items-center gap-1.5 lg:gap-2.5">
            <a href={REPO_URL} className={`${LINK} max-xl:hidden`}>
              <GitHubMark className="mr-1 size-[1.125rem]" /> GitHub
            </a>
            <div className="flex items-center gap-1.5 max-lg:hidden lg:gap-2.5">
              <Account />
            </div>
            <a
              href={download.href}
              className="glossy inline-flex h-[2.625rem] items-center gap-2 rounded-[10px] px-4 text-[0.9375rem] font-medium transition-[filter,scale] active:scale-[0.97] max-sm:px-3"
            >
              <Download className="size-4 sm:hidden" />
              <span className="max-sm:sr-only">Download</span>
            </a>
            <button
              type="button"
              aria-expanded={isSheetOpen}
              aria-label={isSheetOpen ? "Close the menu" : "Open the menu"}
              onClick={() => setIsSheetOpen((current) => !current)}
              className="grid size-10 place-items-center rounded-[10px] transition-colors hover:bg-ink/[0.05] lg:hidden"
            >
              {isSheetOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>

        {isSheetOpen && (
          <nav
            aria-label="Main"
            className="max-h-[calc(100dvh-6rem)] overflow-y-auto border-t border-line px-3 pt-2 pb-4 lg:hidden"
          >
            <div className="grid gap-0.5 sm:grid-cols-2">
              {[...PRODUCT, ...HELP].map((item) => (
                <MenuItem key={item.title} item={item} onPick={() => setIsSheetOpen(false)} />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 border-t border-line pt-3">
              <Account />
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

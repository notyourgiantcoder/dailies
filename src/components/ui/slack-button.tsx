"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { shareUrl } from "./copy-link";

/** Slack's mark, in its four colours. */
function SlackMark({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#E01E5A"
        d="M5.04 15.17a2.52 2.52 0 1 1-2.52-2.52h2.52v2.52Zm1.27 0a2.52 2.52 0 0 1 5.04 0v6.31a2.52 2.52 0 1 1-5.04 0v-6.31Z"
      />
      <path
        fill="#36C5F0"
        d="M8.83 5.04a2.52 2.52 0 1 1 2.52-2.52v2.52H8.83Zm0 1.27a2.52 2.52 0 0 1 0 5.04H2.52a2.52 2.52 0 1 1 0-5.04h6.31Z"
      />
      <path
        fill="#2EB67D"
        d="M18.96 8.83a2.52 2.52 0 1 1 2.52 2.52h-2.52V8.83Zm-1.27 0a2.52 2.52 0 0 1-5.04 0V2.52a2.52 2.52 0 1 1 5.04 0v6.31Z"
      />
      <path
        fill="#ECB22E"
        d="M15.17 18.96a2.52 2.52 0 1 1-2.52 2.52v-2.52h2.52Zm0-1.27a2.52 2.52 0 0 1 0-5.04h6.31a2.52 2.52 0 1 1 0 5.04h-6.31Z"
      />
    </svg>
  );
}

/**
 * Sharing straight into a Slack channel, with the video playing inline. It isn't switched on
 * yet, so pressing it says so and offers the link, which Slack already previews.
 */
export function SlackButton({ recordingId }: { recordingId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [isOpen]);

  const copy = async () => {
    const url = shareUrl(recordingId);
    try {
      if (window.dailiesDesktop) window.dailiesDesktop.copyText(url);
      else await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label="Share to Slack"
        title="Share to Slack"
        onClick={() => {
          setIsOpen(!isOpen);
          setCopied(false);
        }}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-panel px-3 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-hover"
      >
        <SlackMark />
        <span className="max-sm:hidden">Slack</span>
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Share to Slack"
          className="focus-in absolute top-full right-0 z-50 mt-2 w-72 rounded-2xl bg-panel p-4 text-left text-ink shadow-[0_0_0_1px_var(--line),0_24px_60px_-20px_rgb(42_29_92/0.45)]"
        >
          <p className="flex items-center gap-2 font-semibold">
            <SlackMark className="size-5" /> Share to Slack
            <span className="ml-auto rounded-full bg-accent/12 px-2 py-0.5 text-[0.6875rem] font-bold text-accent-strong">
              Soon
            </span>
          </p>
          <p className="mt-2 text-sm leading-snug text-soft">
            Posting to a channel, with the video playing right in Slack, is rolling out soon. Until
            then, paste the link: Slack shows its title and picture.
          </p>
          <button
            type="button"
            onClick={() => void copy()}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-transform active:scale-[0.98]"
          >
            {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
            {copied ? "Link copied" : "Copy link for Slack"}
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { Apple, Bot, Check, Copy, Download, Monitor, Terminal } from "lucide-react";
import { useEffect, useState } from "react";
import { AGENT_PROMPT, DOWNLOADS, REPO_URL } from "@/lib/project";

/** GitHub's mark, for the link to the code. */
export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const DOWNLOAD_LINKS = [
  { href: DOWNLOADS.windows, label: "Windows", icon: <Monitor /> },
  { href: DOWNLOADS.macArm, label: "Mac (Apple silicon)", icon: <Apple /> },
  { href: DOWNLOADS.macIntel, label: "Mac (Intel)", icon: <Apple /> },
  { href: DOWNLOADS.linux, label: "Linux", icon: <Terminal /> },
];

function CopyPromptButton() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      aria-live="polite"
      onClick={() =>
        void navigator.clipboard.writeText(AGENT_PROMPT).then(
          () => setCopied(true),
          () => window.prompt("Copy this prompt", AGENT_PROMPT),
        )
      }
      className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-on-accent transition-colors hover:bg-accent-strong [&_svg]:size-[1.125rem]"
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied. Paste it into your agent" : "Copy prompt for your agent"}
    </button>
  );
}

/** The desktop app: download it, or hand a prompt to a coding agent and let it do the rest. */
export function DesktopSection() {
  return (
    <section className="pt-28 sm:pt-40">
      <h2 id="desktop" className="display scroll-mt-24 text-[clamp(2.1rem,5vw,4rem)]">
        Blimp on your desktop
      </h2>
      <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-soft">
        Record any app, not just a browser tab. The notch or the bar floats above everything and
        stays out of the video, and links work for anyone, just like here.
      </p>
      <div className="mt-8 grid gap-4 sm:mt-12 lg:grid-cols-[2fr_3fr]">
        <div className="mat flex flex-col gap-3 p-6">
          <h3 className="flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:text-accent">
            <Download /> Download
          </h3>
          <p className="text-soft">Free. Open it and press record.</p>
          <div className="mt-1 grid gap-2">
            {DOWNLOAD_LINKS.map(({ href, label, icon }) => (
              <a
                key={href}
                href={href}
                className="flex h-11 items-center gap-2.5 rounded-xl bg-hover px-4 font-medium transition-colors hover:bg-[color-mix(in_oklab,var(--hover),var(--ink)_6%)] [&_svg]:size-[1.125rem]"
              >
                {icon}
                {label}
              </a>
            ))}
          </div>
          <p className="mt-auto pt-2 text-sm text-soft">
            The app isn&apos;t signed yet, so Windows and macOS ask you to confirm the first time.
          </p>
        </div>

        <div className="mat flex min-w-0 flex-col gap-3 p-6">
          <h3 className="flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:text-accent">
            <Bot /> Or let your coding agent set it up
          </h3>
          <p className="text-soft">
            Paste this into Claude Code, Cursor, Codex or any agent that can run commands. It
            downloads the right version, installs it and opens it. Nothing to set up.
          </p>
          <pre className="hardware scroll-slim max-h-56 overflow-auto rounded-xl p-4 text-[0.8125rem] leading-relaxed whitespace-pre-wrap">
            {AGENT_PROMPT}
          </pre>
          <div className="flex flex-wrap items-center gap-3">
            <CopyPromptButton />
            <a
              href={REPO_URL}
              className="inline-flex h-11 items-center gap-2 rounded-xl px-4 font-medium ring-1 ring-line transition-colors hover:bg-hover"
            >
              <GitHubMark className="size-[1.125rem]" /> View on GitHub
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

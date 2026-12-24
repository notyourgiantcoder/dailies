"use client";

import { ArrowDownToLine, Check, ChevronDown, Copy } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { copyText } from "@/lib/copy";
import { AGENT_PROMPT, DOWNLOADS, REPO_URL } from "@/lib/project";
import { Heading } from "./features/heading";
import { AGENT_LOGOS, APPLE_PATH, LINUX_PATH } from "./logos";
import { type Platform, usePlatform, WindowsLogo } from "./platforms";

/** GitHub's mark, for the link to the code. */
export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const Logo = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

/** `isFor` marks the one to offer on that system. Nearly every Mac sold since 2020 is Apple silicon. */
const SYSTEMS: {
  name: string;
  detail: string;
  href: string;
  logo: React.ReactNode;
  isFor?: Platform;
}[] = [
  {
    name: "Windows",
    detail: "10 and 11",
    href: DOWNLOADS.windows,
    logo: <WindowsLogo />,
    isFor: "windows",
  },
  {
    name: "Mac",
    detail: "Apple silicon",
    href: DOWNLOADS.macArm,
    logo: <Logo path={APPLE_PATH} />,
    isFor: "mac",
  },
  { name: "Mac", detail: "Intel", href: DOWNLOADS.macIntel, logo: <Logo path={APPLE_PATH} /> },
  {
    name: "Linux",
    detail: "AppImage",
    href: DOWNLOADS.linux,
    logo: <Logo path={LINUX_PATH} />,
    isFor: "linux",
  },
];

/** The desktop app: download it, or hand a prompt to a coding agent and let it do the rest. */
export function DesktopSection() {
  const platform = usePlatform();
  return (
    <section className="fx-section">
      <Heading
        id="desktop"
        eyebrow="Desktop app"
        title="Blimp on your desktop."
        quiet="Any app, not just a tab."
      >
        The controls float above everything and stay out of the video. Free for Windows, Mac and
        Linux.
      </Heading>

      <div className="get">
        <div className="get-card">
          <h3>Download it</h3>
          <p>Open it, sign in and press record.</p>
          <ul className="get-systems">
            {SYSTEMS.map(({ name, detail, href, logo, isFor }) => {
              const isYours = platform !== null && isFor === platform;
              return (
                <li key={href}>
                  <a href={href} data-yours={isYours || undefined}>
                    {logo}
                    <span>
                      <b>{name}</b>
                      <small>{detail}</small>
                    </span>
                    <ArrowDownToLine className="get-arrow" />
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="get-note">
            It isn&apos;t signed yet, so Windows and macOS ask you to confirm the first time.
          </p>
        </div>

        <AgentCard />
      </div>
    </section>
  );
}

function AgentCard() {
  const [isOpen, setIsOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [isCopied]);

  return (
    <div className="get-card">
      <h3>
        Or ask your agent
        <span aria-hidden="true" className="get-agents">
          {AGENT_LOGOS.slice(0, 4).map(({ name, color, path }, index) => (
            <i key={name} style={{ color, "--i": index } as CSSProperties}>
              <Logo path={path} />
            </i>
          ))}
        </span>
      </h3>
      <p>Paste this into Claude Code, Cursor or any coding agent.</p>
      <div className="get-prompt" data-open={isOpen || undefined}>
        <div id="agent-prompt" className="scroll-slim" tabIndex={isOpen ? 0 : undefined}>
          {AGENT_PROMPT}
        </div>
        <footer>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls="agent-prompt"
            onClick={() => setIsOpen(!isOpen)}
            className="get-more"
          >
            {isOpen ? "Show less" : "Read it all"} <ChevronDown />
          </button>
          <button
            type="button"
            aria-live="polite"
            onClick={() => void copyText(AGENT_PROMPT).then(setIsCopied)}
            className="glossy get-copy"
          >
            {isCopied ? <Check /> : <Copy />} {isCopied ? "Copied" : "Copy prompt"}
          </button>
        </footer>
      </div>
      <p className="get-note">
        It finds the right version, installs it and opens it.{" "}
        <a href={REPO_URL}>
          <GitHubMark /> See the code
        </a>
      </p>
    </div>
  );
}

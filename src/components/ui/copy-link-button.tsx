"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./button";
import { forgetCopiedOnStop, shareUrl, wasCopiedOnStop } from "./copy-link";

const SHOWN_MS = 3000;

export function CopyLinkButton({
  recordingId,
  variant = "quiet",
  iconClassName,
}: {
  recordingId: string;
  variant?: "solid" | "quiet";
  /** Draws it as an icon alone, with these classes, for tight spots like the recording controls. */
  iconClassName?: string;
}) {
  const [copied, setCopied] = useState(() => wasCopiedOnStop(recordingId));

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      forgetCopiedOnStop();
      setCopied(false);
    }, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    const url = shareUrl(recordingId);
    try {
      // The desktop app's floating controls can't use the browser's clipboard.
      if (window.dailiesDesktop) window.dailiesDesktop.copyText(url);
      else await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  if (iconClassName) {
    const label = copied ? "Copied" : "Copy link";
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={copy}
        className={iconClassName}
      >
        {copied ? <Check /> : <Link2 />}
      </button>
    );
  }

  return (
    <Button variant={variant} onClick={copy} aria-live="polite">
      {copied ? <Check /> : <Link2 />}
      {copied ? "Link copied" : "Copy link"}
    </Button>
  );
}

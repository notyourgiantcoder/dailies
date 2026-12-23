"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { sharePath } from "@/lib/api";
import { Button } from "./button";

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
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    const url = new URL(sharePath(recordingId), location.origin).href;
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
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

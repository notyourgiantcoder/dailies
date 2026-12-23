"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./button";
import { forgetCopiedOnStop, shareUrl, wasCopiedOnStop } from "./copy-link";

const SHOWN_MS = 3000;

export function CopyLinkButton({
  recordingId,
  variant = "quiet",
}: {
  recordingId: string;
  variant?: "solid" | "quiet";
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
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <Button variant={variant} onClick={copy} aria-live="polite">
      {copied ? <Check /> : <Link2 />}
      {copied ? "Link copied" : "Copy link"}
    </Button>
  );
}

"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./button";
import { forgetCopiedOnStop, shareUrl, wasCopiedOnStop } from "./copy-link";
import { copyText } from "@/lib/copy";

const SHOWN_MS = 3000;

export function CopyLinkButton({
  recordingId,
  variant = "quiet",
  iconClassName,
  hasTooltip = true,
}: {
  recordingId: string;
  variant?: "solid" | "quiet";
  /** Draws it as an icon alone, with these classes, for tight spots like the recording controls. */
  iconClassName?: string;
  /** Off where something else names the button, like the label beside the edge tab. */
  hasTooltip?: boolean;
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
    if (await copyText(shareUrl(recordingId))) setCopied(true);
  };

  if (iconClassName) {
    const label = copied ? "Copied" : "Copy link";
    return (
      <button
        type="button"
        aria-label={label}
        title={hasTooltip ? label : undefined}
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

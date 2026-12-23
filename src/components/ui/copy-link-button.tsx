"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { sharePath } from "@/lib/api";
import { Button } from "./button";

export function CopyLinkButton({
  recordingId,
  variant = "quiet",
}: {
  recordingId: string;
  variant?: "solid" | "quiet";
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
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <Button variant={variant} onClick={copy} aria-live="polite">
      {copied ? <Check /> : <Link2 />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

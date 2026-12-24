"use client";

import { ArrowRight, HardDrive, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useDay } from "@/components/ui/free-video";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api";
import type { Recording } from "@/lib/recording";

const CHECK_EVERY_MS = 3000;

/**
 * The desktop app records before any storage is connected. Studio still opens for a free video,
 * with this over it first: a nudge to connect storage, or carry on editing. Once storage is
 * connected the video moves there on its own, and the nudge goes away when it has.
 */
export function StorageFirst({
  recording,
  open,
  onMoved,
  onContinue,
}: {
  recording: Recording & { expiresAt: string };
  open: boolean;
  onMoved: (recording: Recording) => void;
  onContinue: () => void;
}) {
  const day = useDay(recording.expiresAt);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let isGone = false;
    const check = async () => {
      const [fresh, account] = await Promise.all([
        api.getRecording(recording.id).catch(() => null),
        fetch("/api/account")
          .then((response) => (response.ok ? response.json() : null))
          .catch(() => null) as Promise<{ storage?: unknown } | null>,
      ]);
      if (isGone) return;
      if (fresh && !fresh.expiresAt) onMoved(fresh);
      else setIsMoving(Boolean(account?.storage));
    };
    void check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    // Coming back from connecting storage in another window counts too.
    window.addEventListener("focus", check);
    return () => {
      isGone = true;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [open, recording.id, onMoved]);

  const back = `/v/${recording.id}?studio`;
  return (
    <Modal
      open={open}
      onOpenChange={(isOpen) => !isOpen && onContinue()}
      title={isMoving ? "Moving your video" : "Keep this video for good?"}
      footer={
        // Side by side, or stacked with the main button on top when the window is narrow.
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row [&>*]:justify-center">
          <Button variant={isMoving ? "accent" : "quiet"} onClick={onContinue}>
            Continue to editor <ArrowRight />
          </Button>
          {!isMoving && (
            <ButtonLink
              href={`/settings/storage?back=${encodeURIComponent(back)}`}
              variant="accent"
            >
              <HardDrive /> Connect storage
            </ButtonLink>
          )}
        </div>
      }
    >
      <div className="flex items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent [&_svg]:size-5">
          {isMoving ? <LoaderCircle className="animate-spin" /> : <HardDrive />}
        </span>
        <p className="text-[0.9375rem] leading-relaxed text-soft">
          {isMoving ? (
            <>
              It&apos;s on its way to your storage, link and all. You can keep editing while it
              moves.
            </>
          ) : (
            <>
              This video is free for now, and we&apos;re keeping it until {day}. You can edit it
              right away. To keep it after that, connect Google Drive or a storage bucket and it
              moves there on its own, edits included.
            </>
          )}
        </p>
      </div>
    </Modal>
  );
}

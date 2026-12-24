"use client";

import { ArrowLeft, HardDrive, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useDay } from "@/components/ui/free-video";
import { api } from "@/lib/api";
import type { Recording } from "@/lib/recording";

const CHECK_EVERY_MS = 3000;

/**
 * The desktop app records before any storage is connected, and asks for it here instead: before
 * a free video is edited. Once storage is connected the video moves there on its own, and Studio
 * opens by itself when it has.
 */
export function StorageFirst({
  recording,
  onMoved,
  onBack,
}: {
  recording: Recording & { expiresAt: string };
  onMoved: (recording: Recording) => void;
  onBack: () => void;
}) {
  const day = useDay(recording.expiresAt);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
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
  }, [recording.id, onMoved]);

  const back = `/v/${recording.id}?studio`;
  return (
    <div className="watch relative isolate grid min-h-dvh place-items-center p-6 text-ink">
      <div className="calm fixed inset-0 -z-10" />
      <main className="mat step-in w-full max-w-md p-7 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent [&_svg]:size-7">
          {isMoving ? <LoaderCircle className="animate-spin" /> : <HardDrive />}
        </span>
        {isMoving ? (
          <>
            <h1 className="display mt-5 text-2xl">Moving your video</h1>
            <p className="mt-2 text-soft">
              It&apos;s on its way to your storage, link and all. Studio opens as soon as it lands.
            </p>
          </>
        ) : (
          <>
            <h1 className="display mt-5 text-2xl">Connect storage to edit</h1>
            <p className="mt-2 text-soft">
              This video is free for now, and we&apos;re keeping it until {day}. Connect Google
              Drive or a storage bucket and it moves there on its own. Then Studio opens.
            </p>
            <ButtonLink
              href={`/settings/storage?back=${encodeURIComponent(back)}`}
              variant="accent"
              className="mt-6 w-full justify-center"
            >
              <HardDrive /> Connect storage
            </ButtonLink>
          </>
        )}
        <Button variant="quiet" className="mt-2 w-full justify-center" onClick={onBack}>
          <ArrowLeft /> Back to the video
        </Button>
      </main>
    </div>
  );
}

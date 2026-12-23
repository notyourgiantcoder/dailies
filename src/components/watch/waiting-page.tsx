"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Room } from "@/components/ui/room";
import type { Recording } from "@/lib/recording";

const CHECK_EVERY_MS = 3000;

/** The link works before the recording ends, so early visitors wait here. */
export function WaitingPage({ recording }: { recording: Recording }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <Room backdrop={recording.edit.backdrop}>
      <main className="m-auto max-w-lg px-6 pb-24 text-center">
        <h1 className="display text-4xl sm:text-5xl">You&apos;re early</h1>
        <p className="mt-4 text-lg">
          This video is still being recorded or uploaded. It will start here on its own, so you can
          leave this page open.
        </p>
      </main>
    </Room>
  );
}

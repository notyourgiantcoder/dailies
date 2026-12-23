"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { sharePath } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { type BackupSession, findInterruptedSessions } from "@/recorder/backup";
import { discardSession, rescueSession } from "@/recorder/rescue";

const LOOK_EVERY_MS = 3000;

/** Appears when a tab closed or crashed before its recording was saved. */
export function RescueNotice() {
  const router = useRouter();
  const [session, setSession] = useState<BackupSession | null>(null);
  const [status, setStatus] = useState<"found" | "working" | "failed">("found");

  // A closed tab can take a moment to let go of its recording, so keep looking.
  useEffect(() => {
    if (session) return;
    const look = () =>
      findInterruptedSessions().then(
        (sessions) => setSession(sessions[0] ?? null),
        // No local storage here, so there can't be anything to rescue.
        () => undefined,
      );
    void look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [session]);

  if (!session) return null;

  const rescue = async () => {
    setStatus("working");
    try {
      await rescueSession(session);
      router.push(`${sharePath(session.id)}?studio`);
    } catch {
      setStatus("failed");
    }
  };

  const discard = async () => {
    setStatus("working");
    try {
      await discardSession(session);
      setSession(null);
    } catch {
      setStatus("failed");
    }
  };

  const isWorking = status === "working";
  return (
    <div
      role="status"
      className="mx-auto mb-4 flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-panel py-2.5 pr-2.5 pl-5"
    >
      <p>
        {status === "failed"
          ? "That didn't work. Check your connection and try again."
          : `Your last recording was cut off. ${formatTime(session.durationMs)} of it is safe on this computer.`}
      </p>
      <span className="flex gap-1">
        <Button onClick={discard} disabled={isWorking}>
          Delete it
        </Button>
        <Button variant="solid" onClick={rescue} disabled={isWorking}>
          {isWorking ? "Working…" : "Get it back"}
        </Button>
      </span>
    </div>
  );
}

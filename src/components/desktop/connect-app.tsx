"use client";

import { CircleCheck, Loader2, MonitorCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";

/** Asks first, so a link someone else sent can't quietly sign their app in as you. */
export function ConnectApp({
  code,
  email,
  imageUrl,
}: {
  code: string;
  email: string;
  imageUrl: string;
}) {
  const [phase, setPhase] = useState<"asking" | "sending" | "done">("asking");
  const [error, setError] = useState<string | null>(null);
  const isValid = /^[\w-]{32,64}$/.test(code);

  const allow = async () => {
    setPhase("sending");
    setError(null);
    const response = await fetch("/api/desktop/handoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (response?.ok) return setPhase("done");
    setError("That didn't work. Go back to the app and press Sign in again.");
    setPhase("asking");
  };

  return (
    <div className="mat flex w-full max-w-md flex-col items-center px-8 py-10 text-center">
      {phase === "done" ? (
        <>
          <CircleCheck className="size-11 text-[#1f9d55]" />
          <h1 className="mt-4 text-2xl font-semibold">You&apos;re signed in</h1>
          <p className="mt-2 text-soft">Go back to Blimp. You can close this tab.</p>
        </>
      ) : (
        <>
          <span className="flex items-center gap-3">
            <Mark className="size-12" />
            <MonitorCheck className="size-6 text-soft" />
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- Clerk's avatar host
              <img src={imageUrl} alt="" className="size-11 rounded-full" />
            )}
          </span>
          <h1 className="mt-5 text-2xl font-semibold">Sign in to Blimp on this computer?</h1>
          <p className="mt-2 text-soft">
            The desktop app will be signed in as <strong className="text-ink">{email}</strong>. Only
            agree if you just pressed Sign in there.
          </p>
          {isValid ? (
            <Button
              variant="solid"
              className="mt-6 w-full"
              disabled={phase === "sending"}
              onClick={allow}
            >
              {phase === "sending" && <Loader2 className="animate-spin" />}
              Sign in the app
            </Button>
          ) : (
            <p className="mt-6 font-medium">This link is broken. Press Sign in in the app again.</p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-live">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}

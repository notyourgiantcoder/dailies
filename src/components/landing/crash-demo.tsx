"use client";

import { Check, History, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Step = "recording" | "closed" | "returned" | "saved";

/** Acts out losing a recording and getting it back. */
export function CrashDemo() {
  const [step, setStep] = useState<Step>("recording");
  const isOpen = step !== "closed";

  return (
    <div className="mat overflow-hidden">
      <div className="flex h-13 items-end gap-2 bg-haze px-4">
        {isOpen && (
          <span className="tab-in flex h-10 items-center gap-3 rounded-t-xl bg-panel pr-2 pl-4 text-sm font-medium">
            {step === "recording" && <span className="size-2 animate-pulse rounded-full bg-live" />}
            Dailies
            <button
              type="button"
              aria-label="Close the example tab"
              disabled={step !== "recording"}
              onClick={() => setStep("closed")}
              className="grid size-6 place-items-center rounded-md hover:bg-hover disabled:opacity-30"
            >
              <X className="size-4" />
            </button>
          </span>
        )}
      </div>
      <div
        key={step}
        aria-live="polite"
        className="step-in flex min-h-56 sm:min-h-72 flex-col items-center justify-center gap-5 p-8 text-center"
      >
        {step === "recording" && (
          <>
            <p className="display text-3xl">2:14 and counting</p>
            <Button variant="outline" onClick={() => setStep("closed")}>
              Close the tab
            </Button>
          </>
        )}
        {step === "closed" && (
          <>
            <p className="display text-3xl">Gone. Or is it?</p>
            <Button variant="solid" onClick={() => setStep("returned")}>
              Open Dailies again
            </Button>
          </>
        )}
        {step === "returned" && (
          <>
            <p className="max-w-[30ch] text-lg">
              Your last recording was cut off. 2:13 of it is safe on this computer.
            </p>
            <Button variant="accent" onClick={() => setStep("saved")}>
              <History /> Get it back
            </Button>
          </>
        )}
        {step === "saved" && (
          <>
            <p className="flex items-center gap-3 text-lg font-medium">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-on-accent">
                <Check className="size-5" />
              </span>
              Uploaded to the same link
            </p>
            <Button onClick={() => setStep("recording")}>
              <RotateCcw /> Play it again
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

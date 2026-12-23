"use client";

import { Camera, ImageUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { openImageFile } from "@/components/editor/open-image";
import { Button } from "@/components/ui/button";
import { ApiError, sharePath } from "@/lib/api";
import { backdropStyle } from "@/lib/backdrops";
import type { Picture } from "@/render/background";
import { CaptureError } from "@/recorder/capture";
import { grabScreen, saveScreenshot } from "@/recorder/screenshot";

/** Starts a screenshot from the screen, a file, a drop or a paste. */
export function ScreenshotSetup({
  canSave,
  canCapture,
}: {
  canSave: boolean;
  canCapture: boolean;
}) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(
    async (getPicture: () => Promise<Picture>) => {
      if (!canSave) return;
      setIsBusy(true);
      setError(null);
      try {
        router.push(`${sharePath(await saveScreenshot(await getPicture()))}?studio`);
      } catch (failure) {
        setIsBusy(false);
        if (failure instanceof CaptureError && failure.cancelled) return;
        const isExplained = failure instanceof CaptureError || failure instanceof ApiError;
        setError(
          isExplained ? failure.message : "That picture couldn't be used. Try a PNG or JPEG.",
        );
      }
    },
    [canSave, router],
  );
  const startFromFile = useCallback(
    (file: File | null | undefined) => file && void start(() => openImageFile(file)),
    [start],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const image = [...(event.clipboardData?.items ?? [])].find((item) =>
        item.type.startsWith("image/"),
      );
      startFromFile(image?.getAsFile());
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [startFromFile]);

  return (
    <>
      <div
        style={backdropStyle("iris")}
        onDragOver={(event) => {
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsOver(false);
          startFromFile(event.dataTransfer.files[0]);
        }}
        className="set grid aspect-video w-full place-items-center overflow-hidden rounded-[1.25rem] p-6 shadow-[0_24px_60px_-24px_rgb(52_28_130/0.35)] max-sm:aspect-[4/5]"
      >
        <div
          className={`grid size-full max-w-3xl place-content-center gap-2 rounded-2xl border-2 border-dashed bg-panel/75 p-6 text-center transition-[border-color,transform] duration-300 ${isOver ? "scale-[1.02] border-accent" : "border-accent/35"}`}
        >
          <p className="display text-3xl sm:text-4xl">
            {isBusy ? "Opening the editor…" : "Take it, tidy it, send it"}
          </p>
          <p className="mx-auto max-w-[40ch] text-soft">
            {canCapture
              ? "Capture a window, tab or screen. You can also drop a picture here or paste one."
              : "Pick a picture from your phone. You can blur parts, draw on it and add a background."}
          </p>
        </div>
      </div>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {canCapture && (
          <Button
            variant="accent"
            disabled={isBusy || !canSave}
            onClick={() => start(grabScreen)}
            className="h-14 px-8 text-lg"
          >
            <Camera /> Take a screenshot
          </Button>
        )}
        <Button
          variant={canCapture ? "outline" : "accent"}
          disabled={isBusy || !canSave}
          onClick={() => picker.current?.click()}
          className="h-14 px-6 text-lg"
        >
          <ImageUp /> Upload a picture
        </Button>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          data-testid="screenshot-file"
          onChange={(event) => {
            startFromFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-4 font-medium">
          {error}
        </p>
      )}
    </>
  );
}

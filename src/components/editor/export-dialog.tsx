"use client";

import { Download, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import { backgroundPath, loadPicture } from "@/components/player/use-picture";
import { Button, IconButton } from "@/components/ui/button";
import { saveFile } from "@/components/ui/save-file";
import type { Edit } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { ExportError } from "@/render/export-error";
import type { VideoFormat } from "@/render/export-video";
import { Segments } from "./controls";

const FORMATS: { value: VideoFormat; label: string }[] = [
  { value: "mp4", label: "MP4 video" },
  { value: "gif", label: "GIF" },
];
const SIZES = {
  mp4: [720, 1080, 1440].map((value) => ({ value, label: `${value}p` })),
  gif: [360, 480, 720].map((value) => ({ value, label: `${value}p` })),
};
const RATES = {
  mp4: [24, 30, 60].map((value) => ({ value, label: `${value} fps` })),
  gif: [10, 15, 20].map((value) => ({ value, label: `${value} fps` })),
};
const DEFAULTS = { mp4: { size: 1080, rate: 30 }, gif: { size: 480, rate: 15 } };

/** Makes a file on this computer. The link never needs it. */
export function ExportDialog({
  recording,
  title,
  edit,
  onOpen,
  trigger,
}: {
  recording: Recording;
  title: string;
  edit: Edit;
  onOpen: () => void;
  /** The button that opens it, when "Export" isn't the right word. */
  trigger?: ReactNode;
}) {
  const [format, setFormat] = useState<VideoFormat>("mp4");
  const [size, setSize] = useState(DEFAULTS.mp4.size);
  const [rate, setRate] = useState(DEFAULTS.mp4.rate);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const job = useRef<AbortController | null>(null);

  const pickFormat = (next: VideoFormat) => {
    setFormat(next);
    setSize(DEFAULTS[next].size);
    setRate(DEFAULTS[next].rate);
  };

  const start = async () => {
    const controller = new AbortController();
    job.current = controller;
    setProgress(0);
    setMessage(null);
    try {
      const { exportVideo } = await import("@/render/export-video");
      const own = backgroundPath(recording.id, edit);
      const file = await exportVideo({
        recording,
        edit,
        background: own ? await loadPicture(own) : undefined,
        format,
        shortSide: size,
        framesPerSecond: rate,
        signal: controller.signal,
        onProgress: setProgress,
      });
      saveFile(file, `${title}.${format}`);
      setMessage("Saved to your downloads.");
    } catch (error) {
      if (controller.signal.aborted) return;
      console.warn(error);
      setMessage(
        error instanceof ExportError ? error.message : "The export stopped. Try a smaller size.",
      );
    } finally {
      setProgress(null);
    }
  };

  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        if (isOpen) onOpen();
        else job.current?.abort();
        setMessage(null);
      }}
    >
      <Dialog.Trigger asChild>
        {trigger ?? (
          <Button variant="outline" title="Export a file" className="max-sm:!px-3">
            <Download /> <span className="max-sm:sr-only">Export</span>
          </Button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgb(24_12_60/0.38)] backdrop-blur-[3px]" />
        <Dialog.Content className="mat fixed top-1/2 left-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-1/2 space-y-4 p-6 text-ink">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">Export a file</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label="Close" className="-mr-2">
                <X />
              </IconButton>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-soft">
            Your link is already up to date. This is for when you need the file itself.
          </Dialog.Description>
          <fieldset disabled={progress !== null} className="space-y-3 disabled:opacity-50">
            <Segments name="Format" options={FORMATS} value={format} onChange={pickFormat} />
            <Segments name="Size" options={SIZES[format]} value={size} onChange={setSize} />
            <Segments name="Frame rate" options={RATES[format]} value={rate} onChange={setRate} />
          </fieldset>
          {progress === null ? (
            <Button variant="accent" onClick={start} className="w-full">
              Export {format.toUpperCase()}
            </Button>
          ) : (
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Export progress"
                aria-valuenow={Math.round(progress * 100)}
                className="h-2 flex-1 overflow-hidden rounded-full bg-line"
              >
                <div
                  style={{ transform: `scaleX(${progress})` }}
                  className="h-full origin-left rounded-full bg-accent"
                />
              </div>
              <span className="w-10 text-right text-sm tabular-nums">
                {Math.round(progress * 100)}%
              </span>
              <Button onClick={() => job.current?.abort()} className="-mr-3 !px-3">
                Cancel
              </Button>
            </div>
          )}
          {message && (
            <p role="status" className="text-sm font-medium">
              {message}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

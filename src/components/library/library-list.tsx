"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AlertDialog } from "radix-ui";
import { Button, IconButton } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { LocalDate } from "@/components/ui/local-date";
import { backgroundPath, usePicture } from "@/components/player/use-picture";
import { BackgroundSwatch } from "@/components/ui/background-swatch";
import { api, imagePath, mediaPath, sharePath } from "@/lib/api";
import { formatTime } from "@/lib/format";
import type { Recording } from "@/lib/recording";
import { clipsOf, totalLength } from "@/lib/timeline";

const POSTER = "max-h-[80%] max-w-[84%] rounded-md shadow-lg";

export function LibraryList({ initial }: { initial: Recording[] }) {
  const [recordings, setRecordings] = useState(initial);
  if (recordings.length === 0) {
    return (
      <p className="mt-4 text-lg">
        Nothing here yet. Recordings and screenshots you make show up on this page.
      </p>
    );
  }
  return (
    <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {recordings.map((recording, index) => (
        <LibraryItem
          key={recording.id}
          index={index}
          recording={recording}
          onDeleted={() => setRecordings((all) => all.filter(({ id }) => id !== recording.id))}
        />
      ))}
    </ul>
  );
}

function LibraryItem({
  recording,
  index,
  onDeleted,
}: {
  recording: Recording;
  index: number;
  onDeleted: () => void;
}) {
  const { id, kind, edit, sharedVersion } = recording;
  const isScreenshot = kind === "screenshot";
  const clips = clipsOf(edit.clips, recording.durationMs);
  const posterTrack = recording.tracks.screen ? "screen" : "camera";
  const own = usePicture(backgroundPath(id, edit));
  return (
    <li
      style={{ "--delay": `${Math.min(index, 8) * 70}ms` } as React.CSSProperties}
      className="focus-in"
    >
      <Link href={sharePath(recording.id)} className="group block rounded-2xl">
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl">
          <BackgroundSwatch
            background={edit.background}
            picture={own}
            ratio={16 / 9}
            className="absolute inset-0"
          />
          {isScreenshot ? (
            // eslint-disable-next-line @next/next/no-img-element -- private, so it can't be optimised
            <img
              src={sharedVersion ? imagePath(id, "final", sharedVersion) : imagePath(id, "screen")}
              alt=""
              loading="lazy"
              className={`absolute m-auto transition-transform duration-300 group-hover:scale-[1.03] ${sharedVersion ? "size-full object-cover" : `${POSTER} inset-0`}`}
            />
          ) : (
            <video
              src={`${mediaPath(id, posterTrack)}#t=${(clips[0].startMs + 100) / 1000}`}
              preload="metadata"
              muted
              playsInline
              tabIndex={-1}
              className={`relative transition-transform duration-300 group-hover:scale-[1.03] ${POSTER}`}
            />
          )}
          <span className="absolute right-2.5 bottom-2.5 rounded-md bg-panel px-1.5 py-0.5 text-sm font-medium tabular-nums">
            {isScreenshot ? "Screenshot" : formatTime(totalLength(clips))}
          </span>
        </div>
        <h2 className="mt-3 truncate text-lg font-semibold">{recording.title}</h2>
      </Link>
      <div className="-mr-2 flex items-center justify-between">
        <LocalDate iso={recording.createdAt} className="text-sm" />
        <span className="flex">
          {(!isScreenshot || sharedVersion) && <CopyLinkButton recordingId={recording.id} />}
          <DeleteButton recording={recording} onDeleted={onDeleted} />
        </span>
      </div>
    </li>
  );
}

function DeleteButton({ recording, onDeleted }: { recording: Recording; onDeleted: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    try {
      await api.deleteRecording(recording.id);
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "It wasn't deleted. Try again.");
    }
  };
  return (
    <AlertDialog.Root onOpenChange={() => setError(null)}>
      <AlertDialog.Trigger asChild>
        <IconButton label={`Delete ${recording.title}`}>
          <Trash2 />
        </IconButton>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-black/45" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 mat p-6 text-ink">
          <AlertDialog.Title className="text-lg font-semibold">
            Delete “{recording.title}”?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-soft">
            {recording.kind === "screenshot" ? "The picture is" : "The video and its comments are"}{" "}
            removed for everyone, and the link stops working. You can&apos;t undo this.
          </AlertDialog.Description>
          {error && (
            <p role="alert" className="mt-3 font-medium">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button>Keep it</Button>
            </AlertDialog.Cancel>
            <Button variant="accent" onClick={remove}>
              Delete
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

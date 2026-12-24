"use client";

import { Player } from "@/components/player/player";
import { Scrubber } from "@/components/player/scrubber";
import { usePlayback } from "@/components/player/use-playback";
import { Mark } from "@/components/ui/mark";
import { sharePath } from "@/lib/api";
import type { Comment, Recording } from "@/lib/recording";

/** Fills the frame it's put in, with a way back to the full page. */
export function EmbedPlayer({
  recording,
  comments,
}: {
  recording: Recording;
  comments: Comment[];
}) {
  const { playback, clips } = usePlayback(recording, recording.edit);
  return (
    <main className="grid h-dvh place-items-center overflow-hidden bg-[#0f1013]">
      <Player
        recording={recording}
        edit={recording.edit}
        playback={playback}
        clips={clips}
        className="!max-w-none !rounded-none !shadow-none !ring-0 max-h-dvh"
        scrubber={
          <Scrubber
            recording={recording}
            edit={recording.edit}
            playback={playback}
            clips={clips}
            comments={comments}
          />
        }
        cover={
          <a
            href={sharePath(recording.id)}
            target="_blank"
            rel="noopener"
            className="pointer-events-auto absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-black/45 py-1 pr-3.5 pl-1 text-sm font-semibold text-white backdrop-blur hover:bg-black/60"
          >
            <Mark className="size-7" />
            <span className="truncate">{recording.title}</span>
          </a>
        }
      />
    </main>
  );
}

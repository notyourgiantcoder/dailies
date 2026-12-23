"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { Player } from "@/components/player/player";
import { Scrubber } from "@/components/player/scrubber";
import { Stage } from "@/components/player/stage";
import { usePlayback } from "@/components/player/use-playback";
import { StudioPanel } from "@/components/studio/studio-panel";
import { StudioTimeline } from "@/components/studio/studio-timeline";
import { useEditor } from "@/components/studio/use-editor";
import { Button, ButtonLink } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Room } from "@/components/ui/room";
import { formatDate } from "@/lib/format";
import type { Comment, Recording } from "@/lib/recording";
import { Comments } from "./comments";
import { Title } from "./title";

const STATUS_TEXT = {
  saved: "Saved. Your link is up to date.",
  saving: "Saving…",
  failed: "Not saved. Check your connection, then make another change.",
};

/** One page for watching and for editing, because they show the same live video. */
export function WatchPage({
  recording,
  initialComments,
  isOwner,
  startInStudio,
}: {
  recording: Recording;
  initialComments: Comment[];
  isOwner: boolean;
  startInStudio: boolean;
}) {
  const { edit, change, status } = useEditor(recording.id, recording.edit);
  const { playback, range } = usePlayback(recording, edit.trim);
  const [comments, setComments] = useState(initialComments);
  const [inStudio, setInStudio] = useState(isOwner && startInStudio);
  const [selectedZoomId, setSelectedZoomId] = useState<string | null>(null);

  const { startMs, endMs } = range;
  const visibleComments = useMemo(
    () => comments.filter(({ atMs }) => atMs >= startMs && atMs <= endMs),
    [comments, startMs, endMs],
  );

  const moveCamera = (x: number, y: number) =>
    change((current) => ({ ...current, camera: { ...current.camera, x, y } }));
  const pickFocus = (x: number, y: number) =>
    change((current) => ({
      ...current,
      zooms: current.zooms.map((zoom) => (zoom.id === selectedZoomId ? { ...zoom, x, y } : zoom)),
    }));

  return (
    <Room
      backdrop={edit.backdrop}
      actions={
        <>
          <ButtonLink href="/library" className="max-sm:hidden">
            Library
          </ButtonLink>
          {isOwner && (
            <Button
              onClick={() => {
                setInStudio(!inStudio);
                setSelectedZoomId(null);
              }}
            >
              {inStudio ? <Check /> : <SlidersHorizontal />}
              {inStudio ? "Done" : "Edit"}
            </Button>
          )}
          <CopyLinkButton recordingId={recording.id} variant="solid" />
        </>
      }
    >
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 content-start gap-x-8 gap-y-6 px-4 pb-12 sm:px-7 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="mx-auto w-full max-w-[calc((100dvh-15rem)*16/9)] min-w-0 max-lg:max-w-none">
          <Player
            playback={playback}
            range={range}
            backdrop={edit.backdrop}
            stage={
              <Stage
                recording={recording}
                edit={edit}
                playback={playback}
                onMoveCamera={inStudio ? moveCamera : undefined}
                onPickFocus={inStudio && selectedZoomId ? pickFocus : undefined}
              />
            }
            timeline={
              inStudio ? (
                <StudioTimeline
                  edit={edit}
                  change={change}
                  durationMs={recording.durationMs}
                  playback={playback}
                  selectedZoomId={selectedZoomId}
                  onSelectZoom={setSelectedZoomId}
                />
              ) : (
                <Scrubber playback={playback} range={range} comments={visibleComments} />
              )
            }
          />
          <div className="mt-4 px-2">
            <Title recordingId={recording.id} title={recording.title} isOwner={isOwner} />
            <p role="status" className="mt-1 text-sm">
              {inStudio ? STATUS_TEXT[status] : formatDate(recording.createdAt)}
            </p>
          </div>
        </div>
        {inStudio ? (
          <StudioPanel
            recording={recording}
            edit={edit}
            change={change}
            selectedZoomId={selectedZoomId}
            onSelectZoom={setSelectedZoomId}
          />
        ) : (
          <Comments
            recordingId={recording.id}
            comments={visibleComments}
            onAdded={(comment) =>
              setComments((current) => [...current, comment].sort((a, b) => a.atMs - b.atMs))
            }
            playback={playback}
            range={range}
          />
        )}
      </main>
    </Room>
  );
}

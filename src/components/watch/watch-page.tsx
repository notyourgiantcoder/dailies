"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { EditorShell } from "@/components/editor/editor-shell";
import { ExportDialog } from "@/components/editor/export-dialog";
import { useEditor } from "@/components/editor/use-editor";
import { Player } from "@/components/player/player";
import { Scrubber } from "@/components/player/scrubber";
import { usePlayback } from "@/components/player/use-playback";
import { Button, ButtonLink } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { LocalDate } from "@/components/ui/local-date";
import { Room } from "@/components/ui/room";
import type { Comment, Recording } from "@/lib/recording";
import { Comments } from "./comments";
import { Title } from "./title";
import { usePoster } from "./use-poster";

type Props = {
  recording: Recording;
  initialComments: Comment[];
  isOwner: boolean;
  startInStudio: boolean;
};

/** One page for watching and for editing, because both show the same live video. */
export function WatchPage({ recording: loaded, initialComments, isOwner, startInStudio }: Props) {
  const [recording, setRecording] = useState(loaded);
  const editor = useEditor(recording.id, recording.edit);
  const { playback, clips } = usePlayback(recording, editor.edit);
  usePoster(recording, editor, isOwner);
  const [comments, setComments] = useState(initialComments);
  const [inStudio, setInStudio] = useState(isOwner && startInStudio);
  const setTitle = (title: string) => setRecording((current) => ({ ...current, title }));

  if (inStudio) {
    return (
      <EditorShell
        recording={recording}
        editor={editor}
        playback={playback}
        clips={clips}
        onTitle={setTitle}
        actions={
          <>
            <ExportDialog
              recording={recording}
              title={recording.title}
              edit={editor.edit}
              onOpen={playback.pause}
            />
            <CopyLinkButton recordingId={recording.id} variant="solid" />
            <Button variant="accent" onClick={() => setInStudio(false)}>
              <Check /> Done
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Room
      actions={
        <>
          <ButtonLink href="/library" className="max-sm:hidden">
            Library
          </ButtonLink>
          {isOwner && (
            <Button onClick={() => setInStudio(true)}>
              <SlidersHorizontal /> Edit
            </Button>
          )}
          <CopyLinkButton recordingId={recording.id} variant="solid" />
        </>
      }
    >
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 content-start gap-x-8 gap-y-6 px-4 pb-12 sm:px-7 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <Player
            recording={recording}
            edit={editor.edit}
            playback={playback}
            clips={clips}
            scrubber={
              <Scrubber
                recording={recording}
                edit={editor.edit}
                playback={playback}
                clips={clips}
                comments={comments}
              />
            }
          />
          <div className="mt-4 px-2">
            <Title
              recordingId={recording.id}
              title={recording.title}
              isOwner={isOwner}
              onSaved={setTitle}
            />
            <LocalDate iso={recording.createdAt} className="mt-1 block text-sm" />
          </div>
        </div>
        <Comments
          recordingId={recording.id}
          comments={comments}
          onAdded={(comment) =>
            setComments((current) => [...current, comment].sort((a, b) => a.atMs - b.atMs))
          }
          playback={playback}
          clips={clips}
        />
      </main>
    </Room>
  );
}

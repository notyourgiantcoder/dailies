"use client";

import { Check, Link2, SlidersHorizontal, X } from "lucide-react";
import { Tabs } from "radix-ui";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { EditorShell } from "@/components/editor/editor-shell";
import { ExportDialog } from "@/components/editor/export-dialog";
import { useEditor } from "@/components/editor/use-editor";
import { useLive } from "@/components/editor/use-live";
import { Player } from "@/components/player/player";
import { Scrubber } from "@/components/player/scrubber";
import { usePlayback } from "@/components/player/use-playback";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { SlackButton } from "@/components/ui/slack-button";
import { LocalDate } from "@/components/ui/local-date";
import { Room } from "@/components/ui/room";
import type { Playback } from "@/components/player/playback";
import type { Clip } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import { totalLength } from "@/lib/timeline";
import type { Comment, Recording } from "@/lib/recording";
import { Comments } from "./comments";
import { noteTabs, SummaryPanel, TranscriptPanel, useNotesArriving } from "./notes";
import { FreeVideoBanner } from "@/components/ui/free-video";
import { LiveAvatars, TeamButton } from "./team-controls";
import { Title } from "./title";
import { usePoster } from "./use-poster";

type Props = {
  recording: Recording;
  initialComments: Comment[];
  isOwner: boolean;
  /** The owner, or someone in the team it's shared with. */
  canEdit: boolean;
  /** The team it's shared with, if any. */
  teamName: string | null;
  startInStudio: boolean;
  /** Set straight after an instant recording, to say the link is ready. */
  justShared?: { copied: boolean } | null;
};

/** One page for watching and for editing, because both show the same live video. */
export function WatchPage({
  recording: loaded,
  initialComments,
  isOwner,
  canEdit,
  teamName: initialTeamName,
  startInStudio,
  justShared = null,
}: Props) {
  const [teamName, setTeamName] = useState(initialTeamName);
  const [recording, setRecording] = useState(loaded);
  const editor = useEditor(recording.id, recording.edit, recording.editVersion);
  const { playback, clips } = usePlayback(recording, editor.edit);
  usePoster(recording, editor, isOwner);
  const [comments, setComments] = useState(initialComments);
  const [inStudio, setInStudio] = useState(canEdit && startInStudio);
  const live = useLive(recording.id, editor, inStudio && teamName !== null);
  const setTitle = (title: string) => setRecording((current) => ({ ...current, title }));
  // Only the notes and the title they may bring; the editor owns the edit.
  const takeNotes = useCallback(
    (fresh: Recording) =>
      setRecording((current) => ({ ...current, title: fresh.title, ai: fresh.ai })),
    [],
  );
  useNotesArriving(recording, takeNotes);

  if (inStudio) {
    return (
      <EditorShell
        recording={recording}
        editor={editor}
        playback={playback}
        clips={clips}
        onTitle={isOwner ? setTitle : undefined}
        actions={
          <>
            {teamName && <LiveAvatars teamName={teamName} {...live} />}
            <ExportDialog
              recording={recording}
              title={recording.title}
              edit={editor.edit}
              onOpen={playback.pause}
            />
            <SlackButton recordingId={recording.id} />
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
            <TeamButton recordingId={recording.id} teamName={teamName} onChange={setTeamName} />
          )}
          {canEdit && (
            <Button onClick={() => setInStudio(true)}>
              <SlidersHorizontal /> Edit
            </Button>
          )}
          <SlackButton recordingId={recording.id} />
          <CopyLinkButton recordingId={recording.id} variant="solid" />
        </>
      }
    >
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 content-start items-start gap-x-6 gap-y-6 px-4 pb-12 sm:px-7 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0">
          {justShared && (
            <SharedBanner
              recordingId={recording.id}
              copied={justShared.copied}
              onEdit={() => setInStudio(true)}
            />
          )}
          {isOwner && recording.expiresAt && <FreeVideoBanner expiresAt={recording.expiresAt} />}
          <div className="mb-4 px-2">
            <Title
              key={recording.title}
              recordingId={recording.id}
              title={recording.title}
              isOwner={isOwner}
              onSaved={setTitle}
            />
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-soft">
              <LocalDate iso={recording.createdAt} />
              {recording.kind === "video" && (
                <>
                  <span aria-hidden>·</span>
                  <span>{formatTime(totalLength(clips))}</span>
                </>
              )}
              {comments.length > 0 && (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    {comments.length} {comments.length === 1 ? "comment" : "comments"}
                  </span>
                </>
              )}
            </p>
          </div>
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
        </div>
        <Sidebar
          recording={recording}
          isOwner={isOwner}
          playback={playback}
          clips={clips}
          onNotes={takeNotes}
          comments={
            <Comments
              recordingId={recording.id}
              comments={comments}
              onAdded={(comment) =>
                setComments((current) => [...current, comment].sort((a, b) => a.atMs - b.atMs))
              }
              playback={playback}
              clips={clips}
            />
          }
          commentCount={comments.length}
        />
      </main>
    </Room>
  );
}

type Tab = "comments" | "summary" | "transcript";

/** Comments, the AI summary and the transcript, one at a time, beside the video. */
function Sidebar({
  recording,
  isOwner,
  playback,
  clips,
  onNotes,
  comments,
  commentCount,
}: {
  recording: Recording;
  isOwner: boolean;
  playback: Playback;
  clips: Clip[];
  onNotes: (recording: Recording) => void;
  comments: ReactNode;
  commentCount: number;
}) {
  const has = noteTabs(recording.ai, isOwner);
  const tabs: { id: Tab; label: string }[] = [
    { id: "comments", label: commentCount ? `Comments ${commentCount}` : "Comments" },
    ...(has.summary ? [{ id: "summary" as const, label: "Summary" }] : []),
    ...(has.transcript ? [{ id: "transcript" as const, label: "Transcript" }] : []),
  ];
  const [chosen, setChosen] = useState<Tab>("comments");
  const tab = tabs.some(({ id }) => id === chosen) ? chosen : "comments";

  return (
    <Tabs.Root
      value={tab}
      onValueChange={(value) => setChosen(value as Tab)}
      className="mat flex flex-col overflow-hidden lg:sticky lg:top-4 lg:h-[min(44rem,calc(100dvh-6.5rem))]"
    >
      <Tabs.List aria-label="About this video" className="flex gap-1 border-b border-line p-2">
        {tabs.map(({ id, label }) => (
          <Tabs.Trigger
            key={id}
            value={id}
            className="h-9 flex-1 rounded-lg px-3 text-sm font-semibold text-soft transition-colors hover:text-ink data-[state=active]:bg-hover data-[state=active]:text-ink"
          >
            {label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="comments" className="flex min-h-0 flex-1 flex-col max-lg:min-h-80">
        {comments}
      </Tabs.Content>
      {has.summary && (
        <Tabs.Content value="summary" className="scroll-slim min-h-0 flex-1 overflow-y-auto">
          <SummaryPanel
            recording={recording}
            isOwner={isOwner}
            playback={playback}
            clips={clips}
            onChange={onNotes}
          />
        </Tabs.Content>
      )}
      {has.transcript && recording.ai && (
        <Tabs.Content
          value="transcript"
          className="scroll-slim min-h-0 flex-1 overflow-y-auto max-lg:max-h-[60dvh]"
        >
          <TranscriptPanel notes={recording.ai} playback={playback} clips={clips} />
        </Tabs.Content>
      )}
    </Tabs.Root>
  );
}

/** Instant mode's finish line: the link is already on the clipboard. */
function SharedBanner({
  recordingId,
  copied,
  onEdit,
}: {
  recordingId: string;
  copied: boolean;
  onEdit: () => void;
}) {
  const [isOpen, setIsOpen] = useState(true);
  // Said once: a reload shouldn't claim the link was copied again.
  useEffect(() => history.replaceState(history.state, "", location.pathname), []);
  if (!isOpen) return null;
  return (
    <div
      role="status"
      className="mat mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 [&>svg]:size-5 [&>svg]:text-accent"
    >
      <Link2 />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{copied ? "Link copied." : "Your video is ready."}</span>{" "}
        <span className="text-soft">
          {copied ? "Paste it anywhere. " : "Copy the link to share it. "}Edits you make later reach
          it too.
        </span>
      </p>
      {!copied && <CopyLinkButton recordingId={recordingId} variant="solid" />}
      <Button variant="outline" onClick={onEdit}>
        <SlidersHorizontal /> Edit in Studio
      </Button>
      <IconButton label="Dismiss" onClick={() => setIsOpen(false)}>
        <X />
      </IconButton>
    </div>
  );
}

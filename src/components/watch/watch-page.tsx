"use client";

import {
  Check,
  Download,
  FileText,
  Link2,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { EditorShell } from "@/components/editor/editor-shell";
import { ExportDialog } from "@/components/editor/export-dialog";
import { useEditor } from "@/components/editor/use-editor";
import { useLive } from "@/components/editor/use-live";
import type { Playback } from "@/components/player/playback";
import { Player } from "@/components/player/player";
import { Scrubber } from "@/components/player/scrubber";
import { VideoSourcesProvider } from "@/components/player/video-sources";
import { usePlayback } from "@/components/player/use-playback";
import {
  collaboratorsOf,
  InviteButton,
  ShareButton,
  useAccess,
} from "@/components/share/share-controls";
import { ShareDialog, useShareDialog } from "@/components/share/share-dialog";
import { AccountButton } from "@/components/ui/account-button";
import { WorkspaceMenu } from "@/components/ui/workspace-menu";
import { Avatar } from "@/components/ui/avatars";
import { Button, IconButton } from "@/components/ui/button";
import { FreeVideoBanner } from "@/components/ui/free-video";
import { TimeAgo } from "@/components/ui/time-ago";
import { api } from "@/lib/api";
import { useDesktop } from "@/lib/desktop";
import type { Clip } from "@/lib/edit";
import type { Reaction } from "@/lib/reactions";
import { chaptersOf, type Comment, type Recording, viewerSettingsOf } from "@/lib/recording";
import type { Person, VideoAccess } from "@/lib/team";
import { CommentBox, CommentList } from "./comments";
import { StorageFirst } from "./storage-first";
import { ChapterList, noteTabs, SummaryPanel, TranscriptPanel, useNotesArriving } from "./notes";
import { type Floater, Floaters, ReactionBar } from "./reactions";
import { LiveAvatars } from "./team-controls";
import { VideoMenu } from "./video-menu";
import { speechOf } from "@/render/speech";
import { linesOf } from "@/lib/script";
import { usePoster } from "./use-poster";

type Props = {
  recording: Recording;
  initialComments: Comment[];
  initialReactions: Reaction[];
  /** Who made it. Null when that couldn't be looked up. */
  author: Person | null;
  isOwner: boolean;
  /** The owner, or someone in the team it's shared with. */
  canEdit: boolean;
  /** The team it's shared with, if any. */
  teamName: string | null;
  startInStudio: boolean;
  /** Whether the person lets AI agents edit, so an open editor should look out for changes. */
  hasAgents: boolean;
  /** Set straight after an instant recording, to say the link is ready. */
  justShared?: { copied: boolean } | null;
};

const FLOAT_MS = 1800;

/** One page for watching and for editing, because both show the same live video. */
export function WatchPage(props: Props) {
  const [inStudio, setInStudio] = useState(props.canEdit && props.startInStudio);
  return (
    <VideoSourcesProvider recording={props.recording} canEdit={props.canEdit} isEditing={inStudio}>
      <WatchOrEdit {...props} inStudio={inStudio} setInStudio={setInStudio} />
    </VideoSourcesProvider>
  );
}

function WatchOrEdit({
  recording: loaded,
  initialComments,
  initialReactions,
  author,
  isOwner,
  canEdit,
  teamName: initialTeamName,
  hasAgents,
  justShared = null,
  inStudio,
  setInStudio,
}: Omit<Props, "startInStudio"> & {
  inStudio: boolean;
  setInStudio: (isOpen: boolean) => void;
}) {
  const [teamName, setTeamName] = useState(initialTeamName);
  const [recording, setRecording] = useState(loaded);
  const editor = useEditor(recording.id, recording.edit, recording.editVersion, recording.cursor);
  const { playback, clips } = usePlayback(recording, editor.edit);
  usePoster(recording, editor, isOwner);
  const [comments, setComments] = useState(initialComments);
  const [reactions, setReactions] = useState(initialReactions);
  const live = useLive(recording.id, editor, {
    isShared: inStudio && teamName !== null,
    hasAgents: inStudio && hasAgents,
  });
  const share = useShareDialog();
  const { access, setAccess } = useAccess(recording.id, canEdit);
  const takeAccess = (next: VideoAccess) => {
    setAccess(next);
    setTeamName(next.team?.name ?? null);
  };
  const change = (changes: Partial<Recording>) =>
    setRecording((current) => ({ ...current, ...changes }));
  // The address says whether Studio is open, so reloading or sharing it lands in the same place.
  const openStudio = (isOpen: boolean) => {
    setInStudio(isOpen);
    const url = new URL(location.href);
    if (isOpen) url.searchParams.set("studio", "");
    else url.searchParams.delete("studio");
    history.replaceState(history.state, "", url.href.replace("studio=", "studio"));
  };
  const videoMenu = (
    <VideoMenu
      recording={recording}
      isOwner={isOwner}
      onChange={change}
      playback={playback}
      clips={clips}
      inStudio={inStudio}
    />
  );
  // Only the notes and the title they may bring; the editor owns the edit.
  const takeNotes = useCallback(
    (fresh: Recording) =>
      setRecording((current) => ({ ...current, title: fresh.title, ai: fresh.ai })),
    [],
  );
  useNotesArriving(recording, takeNotes);
  const desktop = useDesktop();
  const [hasSeenStorageNudge, setHasSeenStorageNudge] = useState(false);
  const moved = useCallback(
    (fresh: Recording) => setRecording((current) => ({ ...current, expiresAt: fresh.expiresAt })),
    [],
  );

  const shareDialog = (
    <ShareDialog
      recording={{ ...recording, edit: editor.edit }}
      open={share.open}
      onOpenChange={share.setOpen}
      tab={share.tab}
      onTab={share.setTab}
      focusInvite={share.focusInvite}
      canEdit={canEdit}
      isOwner={isOwner}
      access={access}
      onAccess={takeAccess}
    />
  );
  const shareButtons = (
    <>
      {canEdit && (
        <InviteButton
          people={collaboratorsOf(access)}
          onInvite={() => share.openAt("share", true)}
        />
      )}
      <ShareButton recordingId={recording.id} onOpen={() => share.openAt("share")} />
    </>
  );

  if (inStudio) {
    return (
      <>
        <EditorShell
          recording={recording}
          editor={editor}
          playback={playback}
          clips={clips}
          title={videoMenu}
          onWriteScript={
            isOwner
              ? async () => {
                  const speech = await speechOf(recording);
                  if (!speech) throw new Error("This video has no sound to write a script from.");
                  change({ ai: await api.startNotes(recording.id, speech) });
                }
              : undefined
          }
          actions={
            <>
              {teamName && <LiveAvatars teamName={teamName} {...live} />}
              <ExportDialog
                recording={recording}
                title={recording.title}
                edit={editor.edit}
                onOpen={playback.pause}
              />
              {shareButtons}
              <Button variant="accent" onClick={() => openStudio(false)}>
                <Check /> Done
              </Button>
            </>
          }
        />
        {shareDialog}
        {/* The desktop app records before storage is connected, and suggests it here, once. */}
        {isOwner && recording.expiresAt && desktop && (
          <StorageFirst
            recording={{ ...recording, expiresAt: recording.expiresAt }}
            open={!hasSeenStorageNudge}
            onMoved={moved}
            onContinue={() => setHasSeenStorageNudge(true)}
          />
        )}
      </>
    );
  }

  return (
    <div className="watch relative isolate flex min-h-dvh flex-col text-ink">
      <div className="calm fixed inset-0 -z-10" />
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-6">
        <WorkspaceMenu />
        {/* On a phone the buttons fill the top row, so the title gets one of its own. */}
        <div className="flex min-w-0 flex-1 max-sm:order-last max-sm:basis-full">{videoMenu}</div>
        <nav aria-label="Video" className="ml-auto flex items-center gap-2">
          {canEdit && (
            <Button
              variant="outline"
              onClick={() => openStudio(true)}
              title="Edit in Studio"
              className="max-sm:!px-3"
            >
              <PenLine /> <span className="max-sm:sr-only">Edit</span>
            </Button>
          )}
          {canEdit && (
            <ExportDialog
              recording={recording}
              title={recording.title}
              edit={editor.edit}
              onOpen={playback.pause}
              trigger={
                <Button variant="outline" className="max-md:hidden">
                  <Download /> Download
                </Button>
              }
            />
          )}
          {shareButtons}
          <AccountButton />
        </nav>
      </header>

      <Watching
        recording={recording}
        author={author}
        isOwner={isOwner}
        canEdit={canEdit}
        editRecording={() => openStudio(true)}
        playback={playback}
        clips={clips}
        edit={editor.edit}
        comments={comments}
        onComment={(comment) =>
          setComments((current) => [...current, comment].sort((a, b) => a.atMs - b.atMs))
        }
        reactions={reactions}
        onReactions={setReactions}
        onNotes={takeNotes}
        onDescription={(description) => change({ description })}
        justShared={justShared}
      />
      {shareDialog}
    </div>
  );
}

type SideTab = "comments" | "summary" | "transcript";

/** The video with its reactions, and beside it the comments and notes. */
function Watching({
  recording,
  author,
  isOwner,
  canEdit,
  editRecording,
  playback,
  clips,
  edit,
  comments,
  onComment,
  reactions,
  onReactions,
  onNotes,
  onDescription,
  justShared,
}: {
  recording: Recording;
  author: Person | null;
  isOwner: boolean;
  canEdit: boolean;
  editRecording: () => void;
  playback: Playback;
  clips: Clip[];
  edit: Recording["edit"];
  comments: Comment[];
  onComment: (comment: Comment) => void;
  reactions: Reaction[];
  onReactions: (update: (current: Reaction[]) => Reaction[]) => void;
  onNotes: (recording: Recording) => void;
  onDescription: (description: string) => void;
  justShared: { copied: boolean } | null;
}) {
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [chosen, setChosen] = useState<SideTab>("comments");
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const commentField = useRef<HTMLTextAreaElement>(null);
  const nextFloater = useRef(0);

  // What the owner turned off is still there for them and their team, so they can see it.
  const viewer = viewerSettingsOf(recording);
  const canComment = canEdit || viewer.comments;
  const canReact = canEdit || viewer.reactions;
  const has = noteTabs(recording.ai, isOwner, canEdit || viewer.notes);
  const chapters = chaptersOf(recording);
  const lines = useMemo(() => linesOf(recording.ai, edit.script), [recording.ai, edit.script]);
  const tabs: { id: SideTab; label: string; icon: React.ReactNode }[] = [
    { id: "comments", label: "Comments", icon: <MessageSquare /> },
    ...(has.summary ? [{ id: "summary" as const, label: "Summary", icon: <Sparkles /> }] : []),
    ...(has.transcript
      ? [{ id: "transcript" as const, label: "Transcript", icon: <FileText /> }]
      : []),
  ];
  const tab = tabs.some(({ id }) => id === chosen) ? chosen : "comments";

  const counts = new Map<string, number>();
  for (const { emoji } of reactions) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);

  const react = (emoji: string) => {
    const reaction = { emoji, atMs: Math.round(playback.getState().timeMs) };
    const id = nextFloater.current++;
    setFloaters((current) => [...current, { id, emoji, x: 12 + Math.random() * 76 }]);
    setTimeout(() => setFloaters((current) => current.filter((each) => each.id !== id)), FLOAT_MS);
    onReactions((current) => [...current, reaction]);
    api.react(recording.id, reaction).catch(() =>
      // Taken back off if it wasn't saved, so the count doesn't lie.
      onReactions((current) => {
        const at = current.lastIndexOf(reaction);
        return at < 0 ? current : [...current.slice(0, at), ...current.slice(at + 1)];
      }),
    );
  };

  const goComment = () => {
    setIsPanelOpen(true);
    setChosen("comments");
    playback.pause();
    // The panel may only just be opening.
    requestAnimationFrame(() => commentField.current?.focus());
  };

  return (
    <main
      className={`mx-auto grid w-full max-w-[1720px] flex-1 content-start items-start gap-6 px-4 pb-12 sm:px-6 ${
        isPanelOpen ? "lg:grid-cols-[minmax(0,1fr)_24.5rem]" : ""
      }`}
    >
      <div className="min-w-0 pt-2">
        {justShared && <SharedBanner copied={justShared.copied} onEdit={editRecording} />}
        {isOwner && recording.expiresAt && <FreeVideoBanner expiresAt={recording.expiresAt} />}
        <div className="relative">
          <Player
            recording={recording}
            edit={edit}
            playback={playback}
            clips={clips}
            cover={<Cover recording={recording} author={author} />}
            scrubber={
              <Scrubber
                recording={recording}
                edit={edit}
                playback={playback}
                clips={clips}
                comments={comments}
                reactions={reactions}
                chapters={chapters}
              />
            }
          />
          <Floaters floaters={floaters} />
          {!isPanelOpen && (
            <IconButton
              label="Show comments"
              onClick={() => setIsPanelOpen(true)}
              className="absolute top-3 right-3 z-30 bg-black/35 text-white backdrop-blur hover:!bg-black/55 max-lg:hidden"
            >
              <PanelRightOpen />
            </IconButton>
          )}
        </div>
        {(canReact || canComment) && (
          <ReactionBar
            counts={counts}
            onReact={canReact ? react : null}
            onComment={canComment ? goComment : null}
          />
        )}
      </div>

      <Tabs.Root
        value={tab}
        onValueChange={(value) => setChosen(value as SideTab)}
        // Hidden only beside the video; below it, on a phone, it's always there.
        className={`${isPanelOpen ? "" : "lg:hidden"} flex flex-col overflow-hidden rounded-[1.5rem] border border-line bg-panel shadow-[0_24px_60px_-34px_rgb(20_22_28/0.4)] lg:sticky lg:top-3 lg:h-[calc(100dvh-5.25rem)] lg:max-h-[52rem]`}
      >
        <div className="flex items-center gap-2 p-3">
          <Tabs.List
            aria-label="About this video"
            className="flex flex-1 gap-1 rounded-xl bg-hover/70 p-1"
          >
            {tabs.map(({ id, label, icon }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-soft transition-colors hover:text-ink data-[state=active]:bg-panel data-[state=active]:text-accent-strong data-[state=active]:shadow-sm [&_svg]:size-[1.125rem]"
              >
                {icon}
                <span className="max-[420px]:sr-only">{label}</span>
                {id === "comments" && comments.length > 0 && (
                  <span className="rounded-full bg-accent/10 px-1.5 text-xs text-accent-strong tabular-nums">
                    {comments.length}
                  </span>
                )}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <IconButton
            label="Hide the side panel"
            onClick={() => setIsPanelOpen(false)}
            className="size-9 text-soft max-lg:hidden"
          >
            <PanelRightClose />
          </IconButton>
        </div>

        <Tabs.Content
          value="comments"
          className="flex min-h-0 flex-1 flex-col focus-visible:outline-none max-lg:min-h-96"
        >
          <div className="scroll-slim min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pt-2 pb-4">
            <About
              key={recording.description ?? ""}
              recording={recording}
              author={author}
              isOwner={isOwner}
              onDescription={onDescription}
            />
            {chapters.length > 0 && (
              <ChapterList chapters={chapters} playback={playback} clips={clips} />
            )}
            <section aria-label="Comments" className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 font-semibold">
                Comments
                {canEdit && !viewer.comments && (
                  <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-medium text-soft">
                    Off for viewers
                  </span>
                )}
              </h3>
              {canComment ? (
                <CommentList comments={comments} playback={playback} clips={clips} />
              ) : (
                <p className="rounded-2xl bg-hover/45 px-6 py-8 text-center text-sm text-soft">
                  Comments are turned off for this video.
                </p>
              )}
            </section>
          </div>
          {canComment && (
            <div className="p-3 pt-0">
              <CommentBox
                recordingId={recording.id}
                playback={playback}
                clips={clips}
                onAdded={onComment}
                fieldRef={commentField}
              />
            </div>
          )}
        </Tabs.Content>
        {has.summary && (
          <Tabs.Content value="summary" className="scroll-slim min-h-0 flex-1 overflow-y-auto">
            <SummaryPanel recording={recording} isOwner={isOwner} onChange={onNotes} />
          </Tabs.Content>
        )}
        {has.transcript && recording.ai && (
          <Tabs.Content
            value="transcript"
            className="scroll-slim min-h-0 flex-1 overflow-y-auto max-lg:max-h-[60dvh]"
          >
            <TranscriptPanel lines={lines} playback={playback} clips={clips} />
          </Tabs.Content>
        )}
      </Tabs.Root>
    </main>
  );
}

/** Over the video before it plays: who made it, when, and its title. */
function Cover({ recording, author }: { recording: Recording; author: Person | null }) {
  return (
    <div className="@container absolute inset-x-0 bottom-0 p-[clamp(1rem,4%,2.5rem)] pb-[clamp(4.5rem,12%,6rem)] text-white">
      <p className="flex items-center gap-2 text-[clamp(0.8125rem,1.3vw,1rem)] font-medium text-white/90">
        {author && <Avatar person={author} size={26} />}
        {author && <span>{author.name}</span>}
        <TimeAgo iso={recording.createdAt} className="text-white/70" />
      </p>
      <p className="display mt-1.5 line-clamp-2 @max-xl:hidden max-w-[22ch] text-[clamp(1.5rem,3.6vw,3rem)] leading-[1.05] [text-wrap:balance] drop-shadow-[0_2px_16px_rgb(0_0_0/0.35)]">
        {recording.title}
      </p>
    </div>
  );
}

/** The title, who made it, and a description its owner can write. */
function About({
  recording,
  author,
  isOwner,
  onDescription,
}: {
  recording: Recording;
  author: Person | null;
  isOwner: boolean;
  onDescription: (description: string) => void;
}) {
  const [value, setValue] = useState(recording.description ?? "");
  const [saved, setSaved] = useState(recording.description ?? "");
  const [error, setError] = useState(false);

  const save = async () => {
    const next = value.trim();
    if (next === saved) return;
    setError(false);
    try {
      await api.updateRecording(recording.id, { description: next });
      setSaved(next);
      onDescription(next);
    } catch {
      setError(true);
    }
  };

  return (
    <section aria-label="About this video">
      <h2 className="text-xl leading-snug font-semibold break-words">{recording.title}</h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-soft">
        {author && <span className="font-medium text-ink/80">{author.name}</span>}
        {author && <span aria-hidden>·</span>}
        <TimeAgo iso={recording.createdAt} />
      </p>
      {isOwner ? (
        <>
          <textarea
            aria-label="Description"
            value={value}
            maxLength={2000}
            rows={1}
            onChange={(event) => setValue(event.target.value)}
            onBlur={() => void save()}
            placeholder="Add a description…"
            className="mt-3 -ml-2 block field-sizing-content min-h-9 w-[calc(100%+1rem)] resize-none rounded-lg bg-transparent px-2 py-1.5 text-[0.9375rem] placeholder:text-soft hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
          />
          {error && (
            <p role="alert" className="text-sm font-medium text-[#c4283a]">
              The description wasn&apos;t saved. Check your connection.
            </p>
          )}
        </>
      ) : (
        recording.description && (
          <p className="mt-3 text-[0.9375rem] whitespace-pre-wrap">{recording.description}</p>
        )
      )}
    </section>
  );
}

/** Instant mode's finish line: the link is already on the clipboard. */
function SharedBanner({ copied, onEdit }: { copied: boolean; onEdit: () => void }) {
  const [isOpen, setIsOpen] = useState(true);
  // Said once: a reload shouldn't claim the link was copied again.
  useEffect(() => history.replaceState(history.state, "", location.pathname), []);
  if (!isOpen) return null;
  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-panel px-4 py-3 [&>svg]:size-5 [&>svg]:text-accent"
    >
      <Link2 />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{copied ? "Link copied." : "Your video is ready."}</span>{" "}
        <span className="text-soft">
          {copied ? "Paste it anywhere. " : "Press Share to send it. "}Edits you make later reach it
          too.
        </span>
      </p>
      <Button variant="outline" onClick={onEdit}>
        <SlidersHorizontal /> Edit in Studio
      </Button>
      <IconButton label="Dismiss" onClick={() => setIsOpen(false)}>
        <X />
      </IconButton>
    </div>
  );
}

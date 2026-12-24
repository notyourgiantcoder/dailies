"use client";

import {
  Bookmark,
  ChevronDown,
  Copy,
  Eye,
  FileText,
  ListVideo,
  Plus,
  Tag,
  Trash2,
  Type,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Switch } from "@/components/editor/controls";
import type { Playback } from "@/components/player/playback";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuCheckItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
} from "@/components/ui/menu";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api";
import type { Clip } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { Playlist } from "@/lib/playlists";
import {
  type Chapter,
  chaptersOf,
  MAX_TAGS,
  type Recording,
  type ViewerSettings,
  viewerSettingsOf,
} from "@/lib/recording";
import { forgetVideo } from "@/lib/video-file";
import { toSource, toWatched } from "@/lib/timeline";

type Open = "details" | "chapters" | "playlists" | "viewer" | "delete" | "failed" | null;
type Change = (changes: Partial<Recording>) => void;

const failureText = (failure: unknown) =>
  failure instanceof Error ? failure.message : "That didn't work. Try again.";

/**
 * The video's title, which opens everything its owner can do to it: rename it, describe it,
 * write chapters, copy it, sort it into playlists and tags, choose what viewers can do, or
 * delete it. Anyone else just sees the title.
 */
export function VideoMenu({
  recording,
  isOwner,
  onChange,
  playback,
  clips,
  inStudio = false,
}: {
  recording: Recording;
  isOwner: boolean;
  onChange: Change;
  playback?: Playback;
  clips: Clip[];
  inStudio?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [failure, setFailure] = useState("");
  const [isCopying, setIsCopying] = useState(false);

  if (!isOwner) {
    return <h1 className="truncate font-semibold">{recording.title}</h1>;
  }
  if (isRenaming) {
    return (
      <RenameField
        recording={recording}
        onDone={(title) => {
          setIsRenaming(false);
          if (title) onChange({ title });
        }}
      />
    );
  }

  const isVideo = recording.kind === "video";
  const duplicate = async () => {
    setIsCopying(true);
    try {
      const copy = await api.duplicateRecording(recording.id);
      router.push(`/v/${copy.id}${inStudio ? "?studio" : ""}`);
    } catch (error) {
      setFailure(failureText(error));
      setOpen("failed");
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <>
      <Menu modal={false}>
        <MenuTrigger
          title="Rename, describe, organise or delete"
          onDoubleClick={() => setIsRenaming(true)}
          className="group -mx-2 flex max-w-full min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-left font-semibold transition-colors hover:bg-hover data-[state=open]:bg-hover"
        >
          <h1 className="truncate">{isCopying ? "Copying…" : recording.title}</h1>
          <ChevronDown className="size-4 shrink-0 text-soft transition-transform group-data-[state=open]:rotate-180" />
        </MenuTrigger>
        <MenuContent
          className="w-64"
          // Renaming puts the cursor in the title, so the menu mustn't take it back.
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <MenuItem icon={<Type />} onSelect={() => setIsRenaming(true)}>
            Rename
          </MenuItem>
          <MenuItem icon={<FileText />} onSelect={() => setOpen("details")}>
            Edit details
          </MenuItem>
          {isVideo && (
            <MenuItem icon={<Bookmark />} onSelect={() => setOpen("chapters")}>
              Chapters
            </MenuItem>
          )}
          <MenuItem icon={<Copy />} onSelect={() => void duplicate()} disabled={isCopying}>
            Duplicate
          </MenuItem>
          <MenuItem icon={<ListVideo />} onSelect={() => setOpen("playlists")}>
            Manage playlists
          </MenuItem>
          <TagsMenu recording={recording} onChange={onChange} />
          <MenuSeparator />
          {isVideo && (
            <MenuItem icon={<Eye />} onSelect={() => setOpen("viewer")}>
              Viewer settings
            </MenuItem>
          )}
          <MenuItem icon={<Trash2 />} isDanger onSelect={() => setOpen("delete")}>
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>

      <DetailsDialog
        key={`details-${open === "details"}`}
        open={open === "details"}
        onClose={() => setOpen(null)}
        recording={recording}
        onChange={onChange}
      />
      {isVideo && (
        <ChaptersDialog
          key={`chapters-${open === "chapters"}`}
          open={open === "chapters"}
          onClose={() => setOpen(null)}
          recording={recording}
          onChange={onChange}
          playback={playback}
          clips={clips}
        />
      )}
      <PlaylistsDialog
        open={open === "playlists"}
        onClose={() => setOpen(null)}
        recordingId={recording.id}
      />
      <ViewerDialog
        open={open === "viewer"}
        onClose={() => setOpen(null)}
        recording={recording}
        onChange={onChange}
      />
      <DeleteDialog
        open={open === "delete"}
        onClose={() => setOpen(null)}
        recording={recording}
        onDeleted={() => router.push("/library")}
      />
      <Modal
        open={open === "failed"}
        onOpenChange={() => setOpen(null)}
        title="It wasn't copied"
        footer={
          <Button variant="accent" onClick={() => setOpen(null)}>
            OK
          </Button>
        }
      >
        <p>{failure}</p>
      </Modal>
    </>
  );
}

/** The title as a box to type in. Enter or clicking away saves it; Escape puts it back. */
function RenameField({
  recording,
  onDone,
}: {
  recording: Recording;
  onDone: (title: string | null) => void;
}) {
  const [value, setValue] = useState(recording.title);
  const isDone = useRef(false);
  const finish = async (save: boolean) => {
    if (isDone.current) return;
    isDone.current = true;
    const title = value.trim();
    if (!save || !title || title === recording.title) return onDone(null);
    try {
      await api.updateRecording(recording.id, { title });
      onDone(title);
    } catch {
      onDone(null);
    }
  };
  return (
    <h1 className="-mx-2 min-w-0 flex-1">
      <input
        aria-label="Title"
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        value={value}
        maxLength={120}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => void finish(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter") void finish(true);
          if (event.key === "Escape") void finish(false);
        }}
        className="w-full max-w-md rounded-lg bg-hover px-2 py-1 font-semibold outline-2 outline-accent/40 focus-visible:outline"
      />
    </h1>
  );
}

const FIELD =
  "rounded-xl border border-line bg-panel px-3 py-2 text-[0.9375rem] placeholder:text-soft focus-visible:border-accent/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/10";

function DetailsDialog({
  open,
  onClose,
  recording,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  recording: Recording;
  onChange: Change;
}) {
  const [title, setTitle] = useState(recording.title);
  const [description, setDescription] = useState(recording.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const changes = { title: title.trim(), description: description.trim() };
    if (!changes.title) return setError("It needs a title.");
    setIsSaving(true);
    setError(null);
    try {
      await api.updateRecording(recording.id, changes);
      onChange(changes);
      onClose();
    } catch (failure) {
      setError(failureText(failure));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Edit details"
      description="Viewers see these beside the video, and in link previews."
      width="32rem"
    >
      <form onSubmit={save} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Title</span>
          <input
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            className={`${FIELD} w-full`}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Description</span>
          <textarea
            value={description}
            maxLength={2000}
            rows={5}
            placeholder="What's it about? Links and notes for whoever watches."
            onChange={(event) => setDescription(event.target.value)}
            className={`${FIELD} w-full resize-y`}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm font-medium text-[#c4283a]">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="accent" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** "1:05" or "65" to milliseconds. Null if it isn't a time. */
function parseTime(text: string) {
  const parts = text.trim().split(":").map(Number);
  if (parts.length === 0 || parts.length > 3 || parts.some((part) => !Number.isFinite(part)))
    return null;
  return parts.reduce((total, part) => total * 60 + part, 0) * 1000;
}

type Row = Chapter & { key: number };

/**
 * Chapters split the video into named parts, shown beside it and on its progress bar. Times
 * are as the video plays after cuts; they're kept against the original, like comments.
 */
function ChaptersDialog({
  open,
  onClose,
  recording,
  onChange,
  playback,
  clips,
}: {
  open: boolean;
  onClose: () => void;
  recording: Recording;
  onChange: Change;
  playback?: Playback;
  clips: Clip[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    chaptersOf(recording).map((chapter, index) => ({ ...chapter, key: index })),
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fromAi = !recording.chapters && (recording.ai?.chapters?.length ?? 0) > 0;
  const now = () => playback?.getState().timeMs ?? 0;

  const update = (key: number, changes: Partial<Chapter>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));

  const add = () => {
    // A little early rather than late: a seek lands on the frame just before where it was asked.
    const atMs = rows.length === 0 ? 0 : Math.floor(now() / 100) * 100;
    setRows((current) =>
      [...current, { atMs, title: "", key: Date.now() }].toSorted((a, b) => a.atMs - b.atMs),
    );
  };

  const save = async () => {
    const chapters = rows
      .map(({ atMs, title }) => ({ atMs, title: title.trim() }))
      .filter(({ title }) => title)
      .toSorted((a, b) => a.atMs - b.atMs);
    if (new Set(chapters.map(({ atMs }) => Math.round(atMs / 1000))).size < chapters.length) {
      return setError("Two chapters start at the same moment. Move one of them.");
    }
    setIsSaving(true);
    setError(null);
    try {
      await api.updateRecording(recording.id, { chapters });
      onChange({ chapters });
      onClose();
    } catch (failure) {
      setError(failureText(failure));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Chapters"
      description={
        fromAi
          ? "AI wrote these. Change them and they're yours."
          : "Name the parts of your video. Viewers can jump straight to them."
      }
      width="36rem"
      footer={
        <>
          <Button onClick={add} className="mr-auto">
            <Plus /> Add at {formatTime(toWatched(clips, rows.length === 0 ? 0 : now()))}
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="accent" onClick={() => void save()} disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className="rounded-xl bg-hover/50 px-4 py-8 text-center text-soft">
          No chapters yet. Play to a moment, then add one there.
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center gap-2">
              <TimeField
                atMs={row.atMs}
                clips={clips}
                onChange={(atMs) => update(row.key, { atMs })}
                onSeek={() => playback?.seek(row.atMs)}
              />
              <input
                aria-label="Chapter name"
                value={row.title}
                maxLength={80}
                autoFocus={!row.title}
                placeholder="Chapter name"
                onChange={(event) => update(row.key, { title: event.target.value })}
                className={`${FIELD} min-w-0 flex-1`}
              />
              <button
                type="button"
                aria-label="Remove chapter"
                onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-soft hover:bg-hover hover:text-[#c4283a] [&_svg]:size-[1.125rem]"
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ol>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </Modal>
  );
}

/** A start time to type, as the video plays. */
function TimeField({
  atMs,
  clips,
  onChange,
  onSeek,
}: {
  atMs: number;
  clips: Clip[];
  onChange: (atMs: number) => void;
  onSeek: () => void;
}) {
  const shown = formatTime(toWatched(clips, atMs));
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const ms = text === null ? null : parseTime(text);
    if (ms !== null) onChange(toSource(clips, ms));
    setText(null);
  };
  return (
    <input
      aria-label="Starts at"
      title="Starts at. Click to jump there."
      value={text ?? shown}
      onFocus={onSeek}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      className={`${FIELD} w-20 shrink-0 text-center tabular-nums`}
    />
  );
}

function PlaylistsDialog({
  open,
  onClose,
  recordingId,
}: {
  open: boolean;
  onClose: () => void;
  recordingId: string;
}) {
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let isGone = false;
    api.listPlaylists().then(
      (found) => !isGone && setPlaylists(found),
      (failure) => !isGone && setError(failureText(failure)),
    );
    return () => {
      isGone = true;
    };
  }, [open]);

  const run = async (call: () => Promise<Playlist[]>) => {
    setError(null);
    try {
      setPlaylists(await call());
    } catch (failure) {
      setError(failureText(failure));
    }
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    await run(() => api.createPlaylist(name.trim(), recordingId));
    setName("");
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        onClose();
        setPlaylists(null);
      }}
      title="Manage playlists"
      description="Put this video in playlists to find it, and others like it, in your library."
    >
      {playlists === null && !error ? (
        <p className="py-6 text-center text-soft">Loading your playlists…</p>
      ) : (
        <ul className="space-y-1">
          {playlists?.map((playlist) => {
            const isIn = playlist.recordingIds.includes(recordingId);
            return (
              <li key={playlist.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <input
                    type="checkbox"
                    checked={isIn}
                    onChange={() =>
                      void run(() => api.putInPlaylist(playlist.id, recordingId, !isIn))
                    }
                    className="size-4 accent-[var(--accent)]"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{playlist.name}</span>
                  <span className="text-sm text-soft tabular-nums">
                    {playlist.recordingIds.length}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={create} className="mt-3 flex gap-2">
        <input
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          placeholder="New playlist name"
          aria-label="New playlist name"
          className={`${FIELD} w-full`}
        />
        <Button type="submit" variant="outline" disabled={!name.trim()}>
          <Plus /> Create
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
      <Link
        href="/library"
        className="mt-4 inline-block text-sm font-semibold text-accent-strong hover:underline"
      >
        See playlists in your library
      </Link>
    </Modal>
  );
}

function TagsMenu({ recording, onChange }: { recording: Recording; onChange: Change }) {
  const [known, setKnown] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const tags = recording.tags ?? [];
  const all = [...new Set([...tags, ...known])];

  const save = (next: string[]) => {
    const before = tags;
    onChange({ tags: next });
    api.updateRecording(recording.id, { tags: next }).catch(() => onChange({ tags: before }));
  };
  const add = () => {
    const tag = draft.trim().slice(0, 24);
    setDraft("");
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) return;
    setKnown((current) => [...new Set([tag, ...current])]);
    save([...tags, tag]);
  };

  return (
    <MenuSub
      icon={<Tag />}
      label={tags.length ? `Tags · ${tags.length}` : "Tags"}
      onOpenChange={(open) => {
        if (open) api.listTags().then(setKnown, () => undefined);
      }}
    >
      <div className="max-h-64 overflow-y-auto">
        {all.length === 0 && <p className="px-3 py-2 text-sm text-soft">No tags yet.</p>}
        {all.map((tag) => (
          <MenuCheckItem
            key={tag}
            checked={tags.includes(tag)}
            onCheckedChange={(isOn) =>
              save(isOn ? [...tags, tag].slice(0, MAX_TAGS) : tags.filter((each) => each !== tag))
            }
          >
            {tag}
          </MenuCheckItem>
        ))}
      </div>
      <DropdownMenu.Separator className="-mx-1.5 my-1.5 h-px bg-line" />
      <div className="flex items-center gap-1.5 p-1">
        <input
          value={draft}
          maxLength={24}
          disabled={tags.length >= MAX_TAGS}
          onChange={(event) => setDraft(event.target.value)}
          // The menu jumps to rows by letter; typing a tag shouldn't.
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") add();
          }}
          placeholder={tags.length >= MAX_TAGS ? `Up to ${MAX_TAGS} tags` : "New tag"}
          aria-label="New tag"
          className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2.5 text-sm placeholder:text-soft focus-visible:border-accent/50 focus-visible:outline-none"
        />
        <button
          type="button"
          aria-label="Add tag"
          onClick={add}
          disabled={!draft.trim()}
          className="glossy grid size-9 place-items-center rounded-lg disabled:opacity-40 [&_svg]:size-4"
        >
          <Plus />
        </button>
      </div>
    </MenuSub>
  );
}

const VIEWER_ROWS: { key: keyof ViewerSettings; label: string; detail: string }[] = [
  { key: "comments", label: "Comments", detail: "Viewers can read and leave comments." },
  { key: "reactions", label: "Reactions", detail: "Viewers can react with emoji." },
  {
    key: "notes",
    label: "AI summary and transcript",
    detail: "Viewers can read what AI wrote about the video.",
  },
];

function ViewerDialog({
  open,
  onClose,
  recording,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  recording: Recording;
  onChange: Change;
}) {
  const settings = viewerSettingsOf(recording);
  const [error, setError] = useState<string | null>(null);
  const set = async (key: keyof ViewerSettings, isOn: boolean) => {
    const viewer = { ...settings, [key]: isOn };
    setError(null);
    onChange({ viewer });
    try {
      await api.updateRecording(recording.id, { viewer });
    } catch (failure) {
      onChange({ viewer: settings });
      setError(failureText(failure));
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Viewer settings"
      description="What people watching through the link can do. You and your team always can."
    >
      <ul className="divide-y divide-line">
        {VIEWER_ROWS.map(({ key, label, detail }) => (
          <li key={key} className="py-3.5 first:pt-1">
            <Switch label={label} isOn={settings[key]} onChange={(isOn) => void set(key, isOn)} />
            <p className="mt-0.5 pr-14 text-sm text-soft">{detail}</p>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </Modal>
  );
}

function DeleteDialog({
  open,
  onClose,
  recording,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  recording: Recording;
  onDeleted: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const remove = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await api.deleteRecording(recording.id);
      void forgetVideo(recording.id);
      onDeleted();
    } catch (failure) {
      setError(failureText(failure));
      setIsDeleting(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Delete “${recording.title}”?`}
      footer={
        <>
          <Button onClick={onClose}>Keep it</Button>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={isDeleting}
            className="inline-flex h-10 items-center rounded-[0.7rem] bg-[#d92d43] px-4 font-semibold text-white transition-colors hover:bg-[#c22238] disabled:opacity-50"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </>
      }
    >
      <p className="text-soft">
        {recording.kind === "screenshot"
          ? "The picture is"
          : "The video, its comments and reactions are"}{" "}
        removed for everyone, and the link stops working. You can&apos;t undo this.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </Modal>
  );
}

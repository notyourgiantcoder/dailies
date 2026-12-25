"use client";

import { Avatar } from "@/components/ui/avatars";
import type { Person } from "@/lib/team";
import {
  Download,
  HardDrive,
  Hash,
  ImageIcon,
  ListVideo,
  Lock,
  Pencil,
  Play,
  Search,
  Trash2,
  Video,
} from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { AlertDialog } from "radix-ui";
import { Segments } from "@/components/editor/controls";
import { Button, ButtonLink } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { LocalDate } from "@/components/ui/local-date";
import { Modal } from "@/components/ui/modal";
import { ReadableVideo } from "@/components/player/readable-video";
import { backgroundPath, usePicture } from "@/components/player/use-picture";
import { BackgroundSwatch } from "@/components/ui/background-swatch";
import { api, imagePath, mediaPath, sharePath } from "@/lib/api";
import { formatTime } from "@/lib/format";
import type { Playlist } from "@/lib/playlists";
import type { Recording } from "@/lib/recording";
import { forgetVideo } from "@/lib/video-file";
import { clipsOf, totalLength } from "@/lib/timeline";
import { FreeVideoPill } from "@/components/ui/free-video";

const POSTER = "max-h-[80%] max-w-[84%] rounded-md shadow-lg";

type Filter = "all" | "video" | "screenshot";
type Group = { kind: "playlist"; id: string } | { kind: "tag"; tag: string } | null;
const ICON_BUTTON =
  "grid size-9 place-items-center rounded-lg text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-[1.125rem]";

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

export function LibraryList({
  initial,
  initialPlaylists,
}: {
  initial: Recording[];
  initialPlaylists: Playlist[];
}) {
  const [recordings, setRecordings] = useState(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [playlists, setPlaylists] = useState(initialPlaylists);
  const [group, setGroup] = useState<Group>(null);

  const videos = recordings.filter(({ kind }) => kind === "video").length;
  const screenshots = recordings.length - videos;
  const hasBoth = videos > 0 && screenshots > 0;
  const words = query.trim().toLowerCase();
  const tags = [...new Set(recordings.flatMap((recording) => recording.tags ?? []))].sort();
  const playlist =
    group?.kind === "playlist" ? playlists.find(({ id }) => id === group.id) : undefined;
  // A playlist keeps the order videos were put in it.
  const inGroup = playlist
    ? playlist.recordingIds.flatMap((id) => recordings.find((each) => each.id === id) ?? [])
    : group?.kind === "tag"
      ? recordings.filter((recording) => recording.tags?.includes(group.tag))
      : recordings;
  const shown = inGroup.filter(
    (recording) =>
      (filter === "all" || !hasBoth || recording.kind === filter) &&
      recording.title.toLowerCase().includes(words),
  );

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="display text-4xl sm:text-5xl">Library</h1>
          <p className="mt-2 text-sm text-soft">
            {recordings.length === 0
              ? "Your videos and screenshots, all in one place."
              : [
                  videos && plural(videos, "video"),
                  screenshots && plural(screenshots, "screenshot"),
                ]
                  .filter(Boolean)
                  .join(" and ")}
          </p>
        </div>
        {recordings.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {hasBoth && (
              <div className="w-full sm:w-72">
                <Segments
                  name="Show"
                  options={[
                    { value: "all", label: "All" },
                    { value: "video", label: "Videos" },
                    { value: "screenshot", label: "Screenshots" },
                  ]}
                  value={filter}
                  onChange={setFilter}
                />
              </div>
            )}
            <label className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soft" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title"
                aria-label="Search by title"
                className="h-10 w-full rounded-xl border border-line bg-panel pr-3 pl-9 text-sm placeholder:text-soft focus-visible:outline-offset-0"
              />
            </label>
          </div>
        )}
      </header>

      {recordings.length > 0 && (playlists.length > 0 || tags.length > 0) && (
        <Groups
          playlists={playlists}
          tags={tags}
          group={playlist || group?.kind === "tag" ? group : null}
          onGroup={setGroup}
          onPlaylists={setPlaylists}
        />
      )}

      {recordings.length === 0 ? (
        <div className="mat mt-10 flex flex-col items-center px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent [&_svg]:size-7">
            <Video />
          </span>
          <h2 className="mt-5 text-xl font-semibold">Nothing here yet</h2>
          <p className="mt-2 max-w-[36ch] text-soft">
            Record here in your browser or in the Blimp desktop app, and each video shows up here
            with its link.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/record" variant="solid">
              <Video /> Record in your browser
            </ButtonLink>
            <ButtonLink href="/#desktop" variant="outline">
              <Download /> Get the desktop app
            </ButtonLink>
            <ButtonLink href="/settings/storage" variant="outline">
              <HardDrive /> Choose storage
            </ButtonLink>
          </div>
        </div>
      ) : shown.length === 0 ? (
        <p className="mt-16 text-center text-soft">
          {words
            ? `Nothing matches “${query.trim()}”.`
            : playlist
              ? "Nothing in this playlist yet. Add videos from the menu by their title."
              : "Nothing here."}
        </p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((recording, index) => (
            <LibraryItem
              key={recording.id}
              index={index}
              recording={recording}
              onDeleted={() => setRecordings((all) => all.filter(({ id }) => id !== recording.id))}
            />
          ))}
        </ul>
      )}
    </>
  );
}

/** One video or screenshot. In a team's library it shows who made it, and can't be deleted. */
export function LibraryItem({
  recording,
  index,
  onDeleted,
  owner,
}: {
  recording: Recording;
  index: number;
  onDeleted?: () => void;
  owner?: Person;
}) {
  const { id, kind, edit, sharedVersion } = recording;
  const isScreenshot = kind === "screenshot";
  const clips = clipsOf(edit.clips, recording.durationMs);
  const posterTrack = recording.tracks.screen ? "screen" : "camera";
  const own = usePicture(backgroundPath(id, edit));
  return (
    <li
      style={{ "--delay": `${Math.min(index, 8) * 60}ms` } as React.CSSProperties}
      className="focus-in mat group relative flex flex-col p-1.5 transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5"
    >
      <Link
        href={sharePath(recording.id)}
        className="block rounded-[0.85rem] after:absolute after:inset-0 after:rounded-[inherit]"
      >
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-[0.85rem]">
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
            <>
              {/* The saved preview is one small picture. A video would load to show a single frame. */}
              {recording.posterVersion ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, so it can't be optimised
                <img
                  src={imagePath(id, "poster", recording.posterVersion)}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <ReadableVideo
                  src={`${mediaPath(id, posterTrack)}#t=${(clips[0].startMs + 100) / 1000}`}
                  preload="metadata"
                  muted
                  playsInline
                  tabIndex={-1}
                  className={`relative transition-transform duration-300 group-hover:scale-[1.03] ${POSTER}`}
                />
              )}
              {!recording.posterVersion && (
                <span className="absolute grid size-12 place-items-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 [&_svg]:size-5 [&_svg]:translate-x-px [&_svg]:fill-current">
                  <Play />
                </span>
              )}
            </>
          )}
          {recording.expiresAt && <FreeVideoPill expiresAt={recording.expiresAt} />}
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums backdrop-blur-sm [&_svg]:size-3.5">
            {isScreenshot ? (
              <>
                <ImageIcon /> Screenshot
              </>
            ) : (
              formatTime(totalLength(clips))
            )}
          </span>
        </div>
        <h2 className="mt-2.5 flex items-center gap-1.5 px-1.5 font-semibold">
          {recording.isPrivate && (
            <Lock aria-label="Private" className="size-3.5 shrink-0 text-soft" strokeWidth={2.5} />
          )}
          <span className="truncate">{recording.title}</span>
        </h2>
        {recording.tags && recording.tags.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1 px-1.5">
            {recording.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-accent/8 px-1.5 py-0.5 text-xs font-medium text-accent-strong"
              >
                #{tag}
              </span>
            ))}
          </p>
        )}
      </Link>
      <div className="relative z-10 flex items-center justify-between gap-2 pr-0.5 pl-3">
        {owner ? (
          <span className="flex min-w-0 items-center gap-2 text-sm text-soft">
            <Avatar person={owner} size={22} />
            <span className="truncate">{owner.name}</span>
          </span>
        ) : (
          <LocalDate iso={recording.createdAt} className="text-sm text-soft" />
        )}
        <span className="flex">
          {(!isScreenshot || sharedVersion) && (
            <CopyLinkButton recordingId={recording.id} iconClassName={ICON_BUTTON} />
          )}
          {onDeleted && <DeleteButton recording={recording} onDeleted={onDeleted} />}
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
      void forgetVideo(recording.id);
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "It wasn't deleted. Try again.");
    }
  };
  return (
    <AlertDialog.Root onOpenChange={() => setError(null)}>
      <AlertDialog.Trigger asChild>
        <button
          type="button"
          aria-label={`Delete ${recording.title}`}
          title="Delete"
          className={`${ICON_BUTTON} hover:!text-live`}
        >
          <Trash2 />
        </button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-[rgb(20_22_28/0.38)] backdrop-blur-[3px]" />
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

const CHIP =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors [&_svg]:size-4";
const chipStyle = (isOn: boolean) =>
  isOn
    ? "border-accent bg-accent text-on-accent"
    : "border-line bg-panel text-ink hover:border-accent/40 hover:bg-hover";

/** Playlists and tags to narrow the library down, and changing the chosen playlist. */
function Groups({
  playlists,
  tags,
  group,
  onGroup,
  onPlaylists,
}: {
  playlists: Playlist[];
  tags: string[];
  group: Group;
  onGroup: (group: Group) => void;
  onPlaylists: (playlists: Playlist[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const chosen =
    group?.kind === "playlist" ? playlists.find(({ id }) => id === group.id) : undefined;

  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [name, setName] = useState("");

  const run = async (call: () => Promise<Playlist[]>) => {
    setError(null);
    try {
      onPlaylists(await call());
      setDialog(null);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      return false;
    }
  };
  const rename = async (event: FormEvent) => {
    event.preventDefault();
    if (chosen && name.trim()) await run(() => api.renamePlaylist(chosen.id, name.trim()));
  };
  const remove = async () => {
    if (chosen && (await run(() => api.deletePlaylist(chosen.id)))) onGroup(null);
  };

  return (
    <nav aria-label="Playlists and tags" className="mt-6 flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={group === null}
        onClick={() => onGroup(null)}
        className={`${CHIP} ${chipStyle(group === null)}`}
      >
        All videos
      </button>
      {playlists.map((playlist) => {
        const isOn = group?.kind === "playlist" && group.id === playlist.id;
        return (
          <button
            key={playlist.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => onGroup(isOn ? null : { kind: "playlist", id: playlist.id })}
            className={`${CHIP} ${chipStyle(isOn)}`}
          >
            <ListVideo /> {playlist.name}
            <span className="tabular-nums opacity-70">{playlist.recordingIds.length}</span>
          </button>
        );
      })}
      {tags.length > 0 && playlists.length > 0 && (
        <span aria-hidden className="mx-1 h-6 w-px bg-line" />
      )}
      {tags.map((tag) => {
        const isOn = group?.kind === "tag" && group.tag === tag;
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={isOn}
            onClick={() => onGroup(isOn ? null : { kind: "tag", tag })}
            className={`${CHIP} ${chipStyle(isOn)}`}
          >
            <Hash /> {tag}
          </button>
        );
      })}
      {chosen && (
        <span className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() => {
              setName(chosen.name);
              setDialog("rename");
            }}
            className={ICON_BUTTON}
            title="Rename playlist"
            aria-label="Rename playlist"
          >
            <Pencil />
          </button>
          <button
            type="button"
            onClick={() => setDialog("delete")}
            className={`${ICON_BUTTON} hover:!text-live`}
            title="Delete playlist"
            aria-label="Delete playlist"
          >
            <Trash2 />
          </button>
        </span>
      )}
      {error && !dialog && (
        <p role="alert" className="w-full text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
      <Modal
        open={dialog === "rename"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Rename playlist"
      >
        <form onSubmit={rename} className="flex gap-2">
          <input
            autoFocus
            value={name}
            maxLength={60}
            aria-label="Playlist name"
            onChange={(event) => setName(event.target.value)}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line px-3 focus-visible:border-accent/50 focus-visible:outline-none"
          />
          <Button type="submit" variant="accent" disabled={!name.trim()}>
            Save
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-[#c4283a]">
            {error}
          </p>
        )}
      </Modal>
      <Modal
        open={dialog === "delete"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`Delete “${chosen?.name ?? ""}”?`}
        footer={
          <>
            <Button onClick={() => setDialog(null)}>Keep it</Button>
            <Button variant="accent" onClick={() => void remove()}>
              Delete playlist
            </Button>
          </>
        }
      >
        <p className="text-soft">The playlist goes. The videos in it stay in your library.</p>
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-[#c4283a]">
            {error}
          </p>
        )}
      </Modal>
    </nav>
  );
}

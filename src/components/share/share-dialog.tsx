"use client";

import { Check, Code2, Copy, Globe, Link2, Lock, Mail, Users, X } from "lucide-react";
import Link from "next/link";
import { Dialog, Tabs } from "radix-ui";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { shapeOf } from "@/components/player/stage";
import { Avatar } from "@/components/ui/avatars";
import { shareUrl } from "@/components/ui/copy-link";
import { api, imagePath } from "@/lib/api";
import type { Recording } from "@/lib/recording";
import type { TeamSummary, VideoAccess } from "@/lib/team";
import { Select } from "@/components/ui/select";
import {
  DiscordMark,
  EmailMark,
  FacebookMark,
  JiraMark,
  LinkedInMark,
  NotionMark,
  RedditMark,
  SlackMark,
  TeamsMark,
  TelegramMark,
  WhatsAppMark,
  XMark,
  YouTubeMark,
  ZohoMark,
} from "./brands";
import { copyText } from "@/lib/copy";

export type ShareTab = "share" | "email" | "embed" | "publish";

const FOR_PICTURES = new Set<ShareTab>(["share", "publish"]);

const TABS: { id: ShareTab; label: string }[] = [
  { id: "share", label: "Share" },
  { id: "email", label: "Email" },
  { id: "embed", label: "Embed" },
  { id: "publish", label: "Publish" },
];

const COPIED_MS = 2200;
const FIELD =
  "h-10 w-full rounded-xl border border-line bg-panel px-3 text-[0.9375rem] placeholder:text-soft focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/15";
const PRIMARY =
  "glossy inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-[0.9375rem] font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.125rem]";
const SECONDARY =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-hover [&_svg]:size-[1.125rem]";

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );

/** Says "Copied" for a moment after a copy. */
function useCopied() {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async (what: string, text: string, html?: string) => {
    try {
      if (html && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([text], { type: "text/plain" }),
          }),
        ]);
      } else if (window.dailiesDesktop) {
        window.dailiesDesktop.copyText(text);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopied(what);
    } catch {
      // Rich copying was refused; plain text still gets there.
      if (await copyText(text)) setCopied(what);
    }
  };
  return { copied, copy };
}

/**
 * Everything about sending a video somewhere: its link and who can edit it, an email-ready
 * thumbnail, an embed, and posting it to other apps.
 */
export function ShareDialog({
  recording,
  open,
  onOpenChange,
  tab,
  onTab,
  canEdit,
  isOwner,
  access,
  onAccess,
  onPrivate,
  focusInvite = false,
}: {
  recording: Recording;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: ShareTab;
  onTab: (tab: ShareTab) => void;
  canEdit: boolean;
  isOwner: boolean;
  access: VideoAccess | null;
  onAccess: (access: VideoAccess) => void;
  /** Its owner made the link private, or opened it to anyone again. */
  onPrivate: (isPrivate: boolean) => void;
  /** Opened from the invite button, so the email field is where typing goes. */
  focusInvite?: boolean;
}) {
  // A screenshot has no player to embed or email; its link and posts still work.
  const tabs = recording.kind === "video" ? TABS : TABS.filter(({ id }) => FOR_PICTURES.has(id));
  const shown = tabs.some(({ id }) => id === tab) ? tab : "share";
  const isWide = shown !== "share";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgb(20_22_28/0.32)] backdrop-blur-[3px]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (!focusInvite) event.preventDefault();
          }}
          style={{
            width: isWide ? "min(58rem, calc(100vw - 2rem))" : "min(35rem, calc(100vw - 2rem))",
          }}
          className="step-in fixed top-1/2 left-1/2 z-50 flex max-h-[min(44rem,calc(100dvh-2rem))] -translate-1/2 flex-col overflow-hidden rounded-[1.5rem] bg-panel text-ink shadow-[0_0_0_1px_var(--line),0_40px_90px_-30px_rgb(20_22_28/0.5)] transition-[width] duration-300 ease-(--settle)"
        >
          <Dialog.Title className="sr-only">Share “{recording.title}”</Dialog.Title>
          <Tabs.Root
            value={shown}
            onValueChange={(next) => onTab(next as ShareTab)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex items-center border-b border-line pr-3 pl-6">
              <Tabs.List aria-label="Ways to share" className="flex flex-1 gap-6">
                {tabs.map(({ id, label }) => (
                  <Tabs.Trigger
                    key={id}
                    value={id}
                    className="relative py-4 text-[0.9375rem] font-semibold text-soft transition-colors hover:text-ink data-[state=active]:text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-accent after:opacity-0 data-[state=active]:after:opacity-100"
                  >
                    {label}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              <Dialog.Close
                aria-label="Close"
                className="grid size-9 place-items-center rounded-full text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-5"
              >
                <X />
              </Dialog.Close>
            </div>
            {recording.isPrivate && shown !== "share" && (
              <p
                role="status"
                className="flex items-center gap-2 border-b border-line bg-hover/60 px-6 py-2.5 text-sm font-medium [&_svg]:size-4"
              >
                <Lock /> This is private, so people you send it to can&apos;t open it. Change that
                under Share.
              </p>
            )}
            <Tabs.Content value="share" className="scroll-slim min-h-0 flex-1 overflow-y-auto">
              <SharePane
                recording={recording}
                canEdit={canEdit}
                isOwner={isOwner}
                access={access}
                onAccess={onAccess}
                onPrivate={onPrivate}
                focusInvite={focusInvite}
              />
            </Tabs.Content>
            <Tabs.Content value="email" className="flex min-h-0 flex-1">
              <EmailPane recording={recording} />
            </Tabs.Content>
            <Tabs.Content value="embed" className="flex min-h-0 flex-1">
              <EmbedPane recording={recording} />
            </Tabs.Content>
            <Tabs.Content value="publish" className="flex min-h-0 flex-1">
              <PublishPane recording={recording} access={access} />
            </Tabs.Content>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold">
      {children}
    </label>
  );
}

/* Share: the link, and who can edit */

function SharePane({
  recording,
  canEdit,
  isOwner,
  access,
  onAccess,
  onPrivate,
  focusInvite,
}: {
  recording: Recording;
  canEdit: boolean;
  isOwner: boolean;
  access: VideoAccess | null;
  onAccess: (access: VideoAccess) => void;
  onPrivate: (isPrivate: boolean) => void;
  focusInvite: boolean;
}) {
  const url = new URL(shareUrl(recording.id));
  const { copied, copy } = useCopied();
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    setNotice(null);
    try {
      const next = await api.inviteToVideo(recording.id, email.trim());
      onAccess(next);
      setNotice(
        `Invited ${email.trim()}. They can edit it in Studio once they sign in to Blimp with that email.`,
      );
      setEmail("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    } finally {
      setIsSending(false);
    }
  };

  const cancel = async (invited: string) => {
    try {
      onAccess(await api.cancelVideoInvite(recording.id, invited));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  const owner = access?.owner;
  const others = access?.team?.members.filter((member) => member.userId !== owner?.userId) ?? [];

  return (
    <div className="space-y-7 p-6">
      <section>
        <Label htmlFor="share-link">Link</Label>
        <div className="flex gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-xl border border-line bg-hover/40 text-[0.9375rem]">
            <span className="shrink-0 border-r border-line px-3 font-semibold">{url.host}</span>
            <input
              id="share-link"
              readOnly
              value={url.pathname}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 truncate bg-transparent px-3 text-soft focus-visible:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void copy("link", url.href)}
            className={`${PRIMARY} h-11`}
            aria-live="polite"
          >
            {copied === "link" ? <Check /> : <Link2 />}
            {copied === "link" ? "Copied" : "Copy link"}
          </button>
        </div>
      </section>

      {canEdit && (
        <section>
          <Label htmlFor="share-invite">Invite people to edit</Label>
          <form onSubmit={invite} className="flex gap-2">
            <input
              id="share-invite"
              type="email"
              required
              autoFocus={focusInvite}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter an email…"
              className={`${FIELD} h-11`}
            />
            <button
              type="submit"
              disabled={isSending || !email.trim()}
              className={`${PRIMARY} h-11`}
            >
              Invite
            </button>
          </form>
          {(notice || error) && (
            <p
              role={error ? "alert" : "status"}
              className={`mt-2 text-sm ${error ? "font-medium text-[#c4283a]" : "text-soft"}`}
            >
              {error ?? notice}
            </p>
          )}
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Who has access</h3>
        <ul className="-mx-2 space-y-0.5">
          <LinkAccess recording={recording} isOwner={isOwner} onPrivate={onPrivate} />
          {owner && (
            <AccessRow
              icon={<Avatar person={owner} size={40} />}
              name={owner.name}
              detail={owner.email ? `${owner.email}${isOwner ? " (you)" : ""}` : undefined}
              role="Creator"
            />
          )}
          {others.map((member) => (
            <AccessRow
              key={member.userId}
              icon={<Avatar person={member} size={40} />}
              name={member.name}
              detail={member.email ?? undefined}
              role="Can edit"
            />
          ))}
          {access?.team?.invited.map((invited) => (
            <AccessRow
              key={invited}
              icon={
                <span className="grid size-10 place-items-center rounded-full bg-hover text-soft [&_svg]:size-[1.125rem]">
                  <Mail />
                </span>
              }
              name={invited}
              detail="Invited, hasn't joined yet"
              role={
                canEdit ? (
                  <button
                    type="button"
                    onClick={() => void cancel(invited)}
                    className="rounded-lg px-2 py-1 text-sm font-medium text-soft hover:bg-hover hover:text-ink"
                  >
                    Cancel
                  </button>
                ) : (
                  "Invited"
                )
              }
            />
          ))}
        </ul>
      </section>

      {isOwner && <TeamPicker recordingId={recording.id} access={access} onAccess={onAccess} />}
    </div>
  );
}

/** Whether the link opens for anyone, which its owner can change at any time. */
function LinkAccess({
  recording: { id, kind, isPrivate = false },
  isOwner,
  onPrivate,
}: {
  recording: Recording;
  isOwner: boolean;
  onPrivate: (isPrivate: boolean) => void;
}) {
  const [failed, setFailed] = useState(false);
  const set = async (next: boolean) => {
    if (next === isPrivate) return;
    setFailed(false);
    onPrivate(next);
    try {
      await api.updateRecording(id, { isPrivate: next });
    } catch {
      onPrivate(isPrivate);
      setFailed(true);
    }
  };
  return (
    <AccessRow
      icon={
        <span className="grid size-10 place-items-center rounded-xl bg-hover text-accent-strong [&_svg]:size-5">
          {isPrivate ? <Lock /> : <Globe />}
        </span>
      }
      name={isPrivate ? "Only people here" : "Anyone with the link"}
      detail={
        failed
          ? "That wasn't saved. Try again."
          : isPrivate
            ? "Nobody else can open the link"
            : kind === "screenshot"
              ? "Can see it"
              : "Can watch, react and comment"
      }
      role={
        isOwner && (
          <Select
            label="Who can open the link"
            value={isPrivate ? "private" : "public"}
            onChange={(next) => void set(next === "private")}
            choices={[
              { value: "public", label: "Public", icon: <Globe /> },
              { value: "private", label: "Private", icon: <Lock /> },
            ]}
            className="w-32"
          />
        )
      }
    />
  );
}

function AccessRow({
  icon,
  name,
  detail,
  role,
}: {
  icon: ReactNode;
  name: string;
  detail?: string;
  role?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-1.5">
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{name}</span>
        {detail && <span className="block truncate text-sm text-soft">{detail}</span>}
      </span>
      {role && <span className="shrink-0 text-sm text-soft">{role}</span>}
    </li>
  );
}

/** Puts the video in one of the owner's teams, whose members can then edit it. */
function TeamPicker({
  recordingId,
  access,
  onAccess,
}: {
  recordingId: string;
  access: VideoAccess | null;
  onAccess: (access: VideoAccess) => void;
}) {
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = access?.team?.id ?? "";

  useEffect(() => {
    let isGone = false;
    api.listTeams().then(
      (found) => !isGone && setTeams(found),
      () => !isGone && setTeams([]),
    );
    return () => {
      isGone = true;
    };
  }, [current]);

  const pick = async (teamId: string) => {
    setError(null);
    try {
      await api.shareWithTeam(recordingId, teamId || null);
      onAccess(await api.getAccess(recordingId));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-hover/60 px-4 py-3">
      <Users className="size-5 shrink-0 text-accent-strong" />
      <div className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">Team</span>
        <span className="text-soft">Everyone in it can edit this in Studio.</span>
      </div>
      <Select
        label="Team"
        value={current || NO_TEAM}
        disabled={teams === null}
        onChange={(teamId) => void pick(teamId === NO_TEAM ? "" : teamId)}
        choices={[
          { value: NO_TEAM, label: "Not in a team" },
          ...(teams ?? []).map((team) => ({ value: team.id, label: team.name })),
        ]}
        className="max-w-56"
      />
      <Link href="/teams" className="text-sm font-semibold text-accent-strong hover:underline">
        Manage teams
      </Link>
      {error && (
        <p role="alert" className="w-full text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </section>
  );
}

/* Email: a picture with a link, ready to paste */

function thumbnailUrl(recording: Recording, withPlay: boolean) {
  const version = recording.posterVersion ?? String(recording.editVersion ?? 0);
  const query = new URLSearchParams({ v: version });
  if (withPlay) query.set("play", "");
  return `${location.origin}/api/recordings/${recording.id}/thumbnail?${query}`;
}

function EmailPane({ recording }: { recording: Recording }) {
  const [style, setStyle] = useState<"thumbnail" | "link">("thumbnail");
  const [withPlay, setWithPlay] = useState(true);
  const [message, setMessage] = useState("");
  const [linkText, setLinkText] = useState("Watch on Blimp");
  const { copied, copy } = useCopied();
  const url = shareUrl(recording.id);
  const thumbnail = thumbnailUrl(recording, withPlay);
  const words = linkText.trim() || "Watch the video";

  const html = [
    message.trim() &&
      `<p style="margin:0 0 12px">${escapeHtml(message.trim()).replace(/\n/g, "<br>")}</p>`,
    style === "thumbnail" &&
      `<a href="${url}"><img src="${thumbnail}" alt="${escapeHtml(recording.title)}" width="480" style="display:block;width:480px;max-width:100%;border-radius:12px;border:0"></a>`,
    `<p style="margin:10px 0 0"><a href="${url}" style="color:#4f9a0a;font-weight:600">${escapeHtml(words)}</a></p>`,
  ]
    .filter(Boolean)
    .join("\n");
  const plain = [message.trim(), `${words}: ${url}`].filter(Boolean).join("\n\n");

  return (
    <SplitPane
      form={
        <>
          <p className="text-soft">
            Share it as a picture with a link. Copy it, then paste it into your email.
          </p>
          <div>
            <Label>Style</Label>
            <Choice
              name="Style"
              value={style}
              onChange={setStyle}
              options={[
                { value: "thumbnail", label: "Thumbnail" },
                { value: "link", label: "Link only" },
              ]}
            />
          </div>
          {style === "thumbnail" && (
            <Toggle
              label="Show play button"
              detail="Draws a play button on the picture."
              isOn={withPlay}
              onChange={setWithPlay}
            />
          )}
          <div>
            <Label htmlFor="email-message">Message</Label>
            <textarea
              id="email-message"
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Add a message…"
              className={`${FIELD} h-auto resize-none py-2.5`}
            />
          </div>
          <div>
            <Label htmlFor="email-link-text">Link text</Label>
            <input
              id="email-link-text"
              value={linkText}
              maxLength={80}
              onChange={(event) => setLinkText(event.target.value)}
              className={FIELD}
            />
          </div>
        </>
      }
      actions={
        <>
          <button type="button" onClick={() => void copy("code", html)} className={SECONDARY}>
            {copied === "code" ? <Check /> : <Code2 />}
            {copied === "code" ? "Copied" : "Copy code"}
          </button>
          <button
            type="button"
            onClick={() => void copy("content", plain, html)}
            className={`${PRIMARY} flex-1`}
          >
            {copied === "content" ? <Check /> : <Copy />}
            {copied === "content" ? "Copied, now paste it" : "Copy content"}
          </button>
        </>
      }
      preview={
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
          <div className="space-y-2.5 border-b border-line px-5 py-4 text-sm text-soft">
            {["Subject", "From", "To"].map((field, index) => (
              <div key={field} className="flex items-center gap-3">
                <span className="w-14">{field}:</span>
                <span
                  style={{ width: `${[58, 40, 46][index]}%` }}
                  className="h-2.5 rounded-full bg-hover"
                />
              </div>
            ))}
          </div>
          <div className="p-5 text-[0.9375rem]">
            {message.trim() && <p className="mb-3 whitespace-pre-wrap">{message.trim()}</p>}
            {style === "thumbnail" && (
              // eslint-disable-next-line @next/next/no-img-element -- the same picture the email gets.
              <img
                src={thumbnail}
                alt=""
                className="aspect-video w-full rounded-xl bg-hover object-cover"
              />
            )}
            <p className="mt-2.5 font-semibold text-accent-strong underline underline-offset-2">
              {words}
            </p>
          </div>
        </div>
      }
    />
  );
}

/* Embed: the player on someone else's page */

function EmbedPane({ recording }: { recording: Recording }) {
  const [size, setSize] = useState<"responsive" | "fixed">("responsive");
  const [width, setWidth] = useState(640);
  const { copied, copy } = useCopied();
  const shape = shapeOf(recording.edit, {
    screen: recording.tracks.screen && 16 / 9,
    camera: recording.tracks.camera && 16 / 9,
  });
  const src = `${location.origin}/embed/${recording.id}`;
  const title = escapeHtml(recording.title);
  const frame = `allow="fullscreen; clipboard-write" allowfullscreen title="${title}"`;
  const code =
    size === "responsive"
      ? `<div style="position:relative;width:100%;aspect-ratio:${shape.toFixed(4)}"><iframe src="${src}" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px" ${frame}></iframe></div>`
      : `<iframe src="${src}" width="${width}" height="${Math.round(width / shape)}" style="border:0;border-radius:12px" ${frame}></iframe>`;

  return (
    <SplitPane
      form={
        <>
          <p className="text-soft">
            Put the player on any website, doc or help centre that takes an embed.
          </p>
          <div>
            <Label>Size</Label>
            <Choice
              name="Size"
              value={size}
              onChange={setSize}
              options={[
                { value: "responsive", label: "Fills the space" },
                { value: "fixed", label: "Fixed width" },
              ]}
            />
          </div>
          {size === "fixed" && (
            <div>
              <Label htmlFor="embed-width">Width</Label>
              <div className="flex items-center gap-2">
                <input
                  id="embed-width"
                  type="number"
                  min={240}
                  max={1920}
                  step={10}
                  value={width}
                  onChange={(event) => setWidth(Number(event.target.value) || 640)}
                  className={`${FIELD} w-32`}
                />
                <span className="text-soft">pixels wide, {Math.round(width / shape)} tall</span>
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="embed-code">Code</Label>
            <textarea
              id="embed-code"
              readOnly
              rows={5}
              value={code}
              onFocus={(event) => event.currentTarget.select()}
              className={`${FIELD} h-auto resize-none py-2.5 font-mono text-[0.8125rem] text-soft`}
            />
          </div>
        </>
      }
      actions={
        <button
          type="button"
          onClick={() => void copy("embed", code)}
          className={`${PRIMARY} flex-1`}
        >
          {copied === "embed" ? <Check /> : <Code2 />}
          {copied === "embed" ? "Copied" : "Copy embed code"}
        </button>
      }
      preview={
        <iframe
          src={src}
          title="How the embed looks"
          style={{ aspectRatio: shape }}
          className="w-full rounded-xl border-0 bg-[#0f1013] shadow-[0_20px_50px_-24px_rgb(20_22_28/0.5)]"
          allow="fullscreen"
        />
      }
    />
  );
}

/* Publish: other apps */

type Destination = {
  id: string;
  name: string;
  mark: ReactNode;
  /** Opens the app's own share window, or copies a message to paste, or isn't ready yet. */
  how: "post" | "paste" | "soon";
  postUrl?: (url: string, text: string) => string;
};

const e = encodeURIComponent;
const DESTINATIONS: Destination[] = [
  { id: "slack", name: "Slack", mark: <SlackMark />, how: "paste" },
  {
    id: "teams",
    name: "Microsoft Teams",
    mark: <TeamsMark />,
    how: "post",
    postUrl: (url, text) => `https://teams.microsoft.com/share?href=${e(url)}&msgText=${e(text)}`,
  },
  { id: "jira", name: "Jira", mark: <JiraMark />, how: "paste" },
  { id: "zoho", name: "Zoho Cliq", mark: <ZohoMark />, how: "paste" },
  { id: "youtube", name: "YouTube", mark: <YouTubeMark />, how: "soon" },
  {
    id: "linkedin",
    name: "LinkedIn",
    mark: <LinkedInMark />,
    how: "post",
    postUrl: (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
  },
  {
    id: "x",
    name: "X",
    mark: <XMark />,
    how: "post",
    postUrl: (url, text) => `https://x.com/intent/post?text=${e(text)}&url=${e(url)}`,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    mark: <WhatsAppMark />,
    how: "post",
    postUrl: (url, text) => `https://wa.me/?text=${e(`${text} ${url}`)}`,
  },
  {
    id: "facebook",
    name: "Facebook",
    mark: <FacebookMark />,
    how: "post",
    postUrl: (url) => `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
  },
  {
    id: "reddit",
    name: "Reddit",
    mark: <RedditMark />,
    how: "post",
    postUrl: (url, text) => `https://www.reddit.com/submit?url=${e(url)}&title=${e(text)}`,
  },
  {
    id: "telegram",
    name: "Telegram",
    mark: <TelegramMark />,
    how: "post",
    postUrl: (url, text) => `https://t.me/share/url?url=${e(url)}&text=${e(text)}`,
  },
  { id: "discord", name: "Discord", mark: <DiscordMark />, how: "paste" },
  { id: "notion", name: "Notion", mark: <NotionMark />, how: "paste" },
  {
    id: "email",
    name: "Email",
    mark: <EmailMark />,
    how: "post",
    postUrl: (url, text) => `mailto:?subject=${e(text)}&body=${e(`${text}\n\n${url}`)}`,
  },
];

function PublishPane({ recording, access }: { recording: Recording; access: VideoAccess | null }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [text, setText] = useState(recording.title);
  const { copied, copy } = useCopied();
  const url = shareUrl(recording.id);
  const chosen = DESTINATIONS.find(({ id }) => id === chosenId) ?? null;
  const picture = recording.posterVersion
    ? imagePath(recording.id, "poster", recording.posterVersion)
    : thumbnailUrl(recording, false);

  const publish = () => {
    if (!chosen) return;
    if (chosen.how === "post" && chosen.postUrl) {
      const address = chosen.postUrl(url, text.trim() || recording.title);
      if (address.startsWith("mailto:")) location.href = address;
      else window.open(address, "_blank", "noopener,noreferrer,width=680,height=760");
    } else if (chosen.how === "paste") {
      void copy("post", [text.trim(), url].filter(Boolean).join("\n"));
    }
  };

  return (
    <SplitPane
      form={
        <>
          <section className="rounded-2xl border border-line p-4">
            <h3 className="mb-3 font-semibold">1. Destination</h3>
            <div role="radiogroup" aria-label="Where to post it" className="flex flex-wrap gap-2">
              {DESTINATIONS.map((destination) => (
                <button
                  key={destination.id}
                  type="button"
                  role="radio"
                  aria-checked={destination.id === chosenId}
                  onClick={() => setChosenId(destination.id)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-panel pr-3.5 pl-2.5 text-sm font-semibold transition-colors hover:border-accent/40 hover:bg-hover/50 aria-checked:border-accent aria-checked:bg-accent/[0.07] aria-checked:ring-2 aria-checked:ring-accent/20"
                >
                  {destination.mark}
                  {destination.name}
                  {destination.how === "soon" && <SoonPill />}
                </button>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-line p-4">
            <label htmlFor="publish-text" className="mb-3 block font-semibold">
              2. Message{" "}
              <span className="font-normal text-soft">{text.trim() ? "" : "(optional)"}</span>
            </label>
            <textarea
              id="publish-text"
              rows={3}
              value={text}
              maxLength={280}
              onChange={(event) => setText(event.target.value)}
              className={`${FIELD} h-auto resize-none py-2.5`}
            />
          </section>
        </>
      }
      actions={
        <button
          type="button"
          disabled={!chosen || chosen.how === "soon"}
          onClick={publish}
          className={`${PRIMARY} flex-1`}
        >
          {!chosen
            ? "Pick where to post it"
            : chosen.how === "soon"
              ? `${chosen.name} is coming soon`
              : chosen.how === "paste"
                ? copied === "post"
                  ? `Copied. Paste it into ${chosen.name}`
                  : `Copy for ${chosen.name}`
                : `Post to ${chosen.name}`}
        </button>
      }
      preview={
        chosen ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
              <div className="flex items-center gap-2.5 px-4 pt-4">
                {access?.owner ? (
                  <Avatar person={access.owner} size={36} />
                ) : (
                  <span className="size-9 rounded-full bg-hover" />
                )}
                <span className="text-sm">
                  <span className="block font-semibold">{access?.owner.name ?? "You"}</span>
                  <span className="flex items-center gap-1.5 text-soft">
                    {chosen.mark} on {chosen.name}
                  </span>
                </span>
              </div>
              {text.trim() && <p className="px-4 pt-3 text-[0.9375rem]">{text.trim()}</p>}
              <div className="m-4 overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- the link's own preview. */}
                <img src={picture} alt="" className="aspect-video w-full bg-hover object-cover" />
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-semibold">{recording.title}</p>
                  <p className="text-xs text-soft">{new URL(url).host}</p>
                </div>
              </div>
            </div>
            <p className="text-sm text-soft">{HOW_NOTES[chosen.how](chosen.name)}</p>
          </div>
        ) : (
          <div className="grid h-full min-h-64 place-content-center justify-items-center gap-3 text-center text-soft">
            <span className="grid h-36 w-24 place-items-center rounded-2xl border-2 border-dashed border-line">
              <Globe className="size-6" />
            </span>
            <p className="font-semibold text-ink">No destination picked</p>
            <p className="max-w-60 text-sm">Pick an app on the left to see how your post looks.</p>
          </div>
        )
      }
    />
  );
}

const HOW_NOTES: Record<Destination["how"], (name: string) => string> = {
  post: (name) => `${name} opens with your post ready. Check it there, then send it.`,
  paste: (name) =>
    `Paste the message into ${name}: the link unfolds into the video's preview. Posting straight from Blimp is coming soon.`,
  soon: (name) =>
    `Uploading straight to ${name} is coming soon. For now, download the video and upload it there.`,
};

function SoonPill() {
  return (
    <span className="rounded-full bg-accent/12 px-1.5 py-0.5 text-[0.6875rem] font-bold tracking-wide text-accent-strong uppercase">
      Soon
    </span>
  );
}

/* Pieces the wide tabs share */

function SplitPane({
  form,
  actions,
  preview,
}: {
  form: ReactNode;
  actions: ReactNode;
  preview: ReactNode;
}) {
  return (
    <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col md:border-r md:border-line">
        <div className="scroll-slim min-h-0 flex-1 space-y-5 overflow-y-auto p-6">{form}</div>
        <div className="flex gap-2 border-t border-line p-4">{actions}</div>
      </div>
      <div className="scroll-slim min-h-0 overflow-y-auto bg-hover/40 p-6 max-md:hidden">
        <p className="mb-3 text-sm font-semibold">Preview</p>
        {preview}
      </div>
    </div>
  );
}

function Choice<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-1 rounded-xl bg-hover p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-9 flex-1 rounded-lg px-2 text-sm font-semibold text-soft transition-colors hover:text-ink aria-checked:bg-panel aria-checked:text-ink aria-checked:shadow-sm"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  label,
  detail,
  isOn,
  onChange,
}: {
  label: string;
  detail: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => onChange(!isOn)}
      className="group flex w-full items-center justify-between gap-4 text-left"
    >
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="text-sm text-soft">{detail}</span>
      </span>
      <span className="h-7 w-12 shrink-0 rounded-full bg-line p-[3px] transition-colors group-aria-checked:bg-accent">
        <span className="block size-[1.375rem] rounded-full bg-white shadow-sm transition-transform duration-300 ease-(--settle) group-aria-checked:translate-x-5" />
      </span>
    </button>
  );
}

/** Whether the share window is open, on which tab, and whether it opened to invite someone. */
export function useShareDialog() {
  const [state, setState] = useState<{ open: boolean; tab: ShareTab; focusInvite: boolean }>({
    open: false,
    tab: "share",
    focusInvite: false,
  });
  return {
    ...state,
    openAt: (tab: ShareTab, focusInvite = false) => setState({ open: true, tab, focusInvite }),
    setOpen: (open: boolean) => setState((current) => ({ ...current, open })),
    setTab: (tab: ShareTab) => setState((current) => ({ ...current, tab, focusInvite: false })),
  };
}

/** Radix keeps the empty value for "nothing picked", so not being in a team needs a name. */
const NO_TEAM = "none";

"use client";

import { Check, Link2, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { AvatarStack } from "@/components/ui/avatars";
import { shareUrl } from "@/components/ui/copy-link";
import { api } from "@/lib/api";
import type { Person, VideoAccess } from "@/lib/team";
import { copyText } from "@/lib/copy";

/** Who can edit a video, for people who can edit it. Null until loaded, or for viewers. */
export function useAccess(recordingId: string, canEdit: boolean) {
  const [access, setAccess] = useState<VideoAccess | null>(null);
  useEffect(() => {
    if (!canEdit) return;
    let isGone = false;
    api.getAccess(recordingId).then(
      (found) => !isGone && setAccess(found),
      // The share window still works without the list of people.
      () => undefined,
    );
    return () => {
      isGone = true;
    };
  }, [recordingId, canEdit]);
  return { access, setAccess };
}

/** Everyone who can edit it: its owner first, then the rest of its team. */
export function collaboratorsOf(access: VideoAccess | null): Person[] {
  if (!access) return [];
  const rest = access.team?.members.filter((member) => member.userId !== access.owner.userId);
  return [access.owner, ...(rest ?? [])];
}

/** "Share" opens the share window; the link half beside it copies the link straight away. */
export function ShareButton({ recordingId, onOpen }: { recordingId: string; onOpen: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (await copyText(shareUrl(recordingId))) setCopied(true);
  };

  return (
    <span className="glossy inline-flex h-10 shrink-0 items-stretch overflow-hidden rounded-[0.7rem]">
      <button
        type="button"
        onClick={onOpen}
        className="px-4 text-[0.9375rem] font-semibold transition-colors hover:bg-white/10"
      >
        Share
      </button>
      <span aria-hidden className="my-2 w-px bg-white/30" />
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Link copied" : "Copy link"}
        title={copied ? "Link copied" : "Copy link"}
        aria-live="polite"
        className="grid w-10 place-items-center transition-colors hover:bg-white/10 [&_svg]:size-[1.125rem]"
      >
        {copied ? <Check /> : <Link2 />}
      </button>
    </span>
  );
}

/** The faces of everyone who can edit it, and a + to invite someone else. */
export function InviteButton({ people, onInvite }: { people: Person[]; onInvite: () => void }) {
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        onClick={onInvite}
        aria-label="Invite people to edit with you"
        title="Invite people to edit with you"
        className="grid size-9 place-items-center rounded-full border border-dashed border-accent/45 bg-panel/70 text-accent-strong transition-colors hover:border-accent hover:bg-accent/10 [&_svg]:size-[1.125rem]"
      >
        <Plus />
      </button>
      {people.length > 0 && (
        <button
          type="button"
          onClick={onInvite}
          aria-label={`${people.length} ${people.length === 1 ? "person" : "people"} can edit this`}
          className="rounded-full max-sm:hidden"
        >
          <AvatarStack people={people} most={3} size={32} />
        </button>
      )}
    </span>
  );
}

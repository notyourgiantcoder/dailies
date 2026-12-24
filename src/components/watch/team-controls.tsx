"use client";

import { Check, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AvatarStack } from "@/components/ui/avatars";
import { api } from "@/lib/api";
import type { Person, Presence, TeamSummary } from "@/lib/team";

/**
 * Shares a video with one of your teams, so its members can open it in Studio too. The file
 * stays in your storage; they can only change how it looks.
 */
export function TeamButton({
  recordingId,
  teamName,
  onChange,
}: {
  recordingId: string;
  teamName: string | null;
  onChange: (teamName: string | null) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let isGone = false;
    api.listTeams().then(
      (found) => !isGone && setTeams(found),
      () => !isGone && setError("Your teams couldn't be loaded."),
    );
    const close = (event: PointerEvent | KeyboardEvent) => {
      const isOutside =
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node);
      if (isOutside) setIsOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      isGone = true;
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [isOpen]);

  const pick = async (team: TeamSummary | null) => {
    setError(null);
    try {
      await api.shareWithTeam(recordingId, team?.id ?? null);
      onChange(team?.name ?? null);
      setIsOpen(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-10 max-w-48 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors hover:bg-hover"
      >
        <Users className="size-4 shrink-0" />
        <span className="truncate">{teamName ?? "Team"}</span>
      </button>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Share with a team"
          className="focus-in absolute top-full right-0 z-50 mt-2 w-72 rounded-2xl bg-panel p-2 text-ink shadow-[0_0_0_1px_var(--line),0_24px_60px_-20px_rgb(42_29_92/0.45)]"
        >
          <p className="px-2 pt-1.5 pb-2 text-sm text-soft">
            Your team can open it in Studio and edit it with you. It stays in your storage.
          </p>
          {teams === null && !error && <p className="px-2 py-2 text-sm text-soft">Loading…</p>}
          {teams?.map((team) => (
            <button
              key={team.id}
              type="button"
              onClick={() => void pick(team)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-hover"
            >
              <AvatarStack people={team.people} most={3} size={24} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{team.name}</span>
              {team.name === teamName && <Check className="size-4 text-accent" />}
            </button>
          ))}
          {teams && teamName && (
            <button
              type="button"
              onClick={() => void pick(null)}
              className="w-full rounded-xl px-2 py-2 text-left text-sm font-medium text-soft hover:bg-hover hover:text-ink"
            >
              Stop sharing with {teamName}
            </button>
          )}
          <Link
            href="/teams"
            className="mt-1 flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-accent-strong hover:bg-hover"
          >
            <Plus className="size-4" /> {teams?.length ? "Manage teams" : "Create a team"}
          </Link>
          {error && (
            <p role="alert" className="px-2 py-1.5 text-sm font-medium text-[#c4283a]">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Who else has this video open in Studio, and a word when one of them changes it. */
export function LiveAvatars({
  teamName,
  people,
  changedBy,
}: {
  teamName: string;
  people: Presence[];
  changedBy: Person | null;
}) {
  const names = people.map((person) => person.name).join(", ");
  return (
    <div className="relative flex items-center gap-2 pr-1">
      <span
        title={people.length ? `Editing now: ${names}` : `Shared with ${teamName}`}
        className="flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-xs font-semibold text-soft"
      >
        {people.length > 0 ? (
          <>
            <AvatarStack people={people} rings size={28} />
            <span className="flex items-center gap-1.5 max-md:hidden">
              <span className="size-1.5 animate-pulse rounded-full bg-[#2f9e44]" />
              Live
            </span>
          </>
        ) : (
          <>
            <Users className="ml-1.5 size-4" />
            <span className="max-w-28 truncate max-md:hidden">{teamName}</span>
          </>
        )}
      </span>
      {changedBy && (
        <span
          role="status"
          className="focus-in absolute top-full right-0 z-40 mt-2 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {changedBy.name} changed it
        </span>
      )}
    </div>
  );
}

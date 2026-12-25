"use client";

import { ArrowRight, Mail, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AvatarStack } from "@/components/ui/avatars";
import { Button, ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";
import { api } from "@/lib/api";
import type { InviteView, TeamSummary } from "@/lib/team";
import { useMyInvites } from "./use-team";

/** Your teams, invites waiting for you, and a way to start a new team. */
export function TeamsPage({
  initialTeams,
  initialInvites,
}: {
  initialTeams: TeamSummary[];
  initialInvites: InviteView[];
}) {
  const router = useRouter();
  const [invites, forgetInvite] = useMyInvites(initialInvites);
  const [name, setName] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setIsBusy(true);
    setError(null);
    try {
      const { id } = await api.createTeam(name.trim());
      router.push(`/teams/${id}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      setIsBusy(false);
    }
  };

  const answer = async (invite: InviteView, accept: boolean) => {
    setError(null);
    try {
      await api.answerInvite(invite.teamId, accept);
      forgetInvite(invite.teamId);
      if (accept) router.push(`/teams/${invite.teamId}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  return (
    <Room
      actions={
        <ButtonLink href="/library" variant="outline" className="max-sm:hidden">
          Library
        </ButtonLink>
      }
    >
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 sm:px-7">
        <h1 className="display text-4xl sm:text-5xl">Teams</h1>
        <p className="mt-3 max-w-[58ch] text-soft">
          Share videos with a team and edit them together in Studio. You&apos;ll see who else is
          editing, and their changes show up in seconds. Videos stay in their owner&apos;s storage.
        </p>

        {invites.length > 0 && (
          <section aria-label="Invites" className="mt-8 grid gap-2">
            {invites.map((invite) => (
              <div
                key={invite.teamId}
                className="focus-in flex flex-wrap items-center gap-3 rounded-2xl bg-accent/10 p-3 pl-4"
              >
                <Mail className="size-5 text-accent" />
                <p className="min-w-0 flex-1">
                  <span className="font-semibold">{invite.invitedBy.name}</span> invited you to{" "}
                  <span className="font-semibold">{invite.teamName}</span>
                </p>
                <Button onClick={() => void answer(invite, false)}>Decline</Button>
                <Button variant="solid" onClick={() => void answer(invite, true)}>
                  Join
                </Button>
              </div>
            ))}
          </section>
        )}

        <ul className="mt-8 grid gap-3">
          {initialTeams.map((team) => (
            <li key={team.id}>
              <Link
                href={`/teams/${team.id}`}
                className="mat group flex items-center gap-4 p-4 transition-transform hover:-translate-y-0.5"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent">
                  <Users className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-semibold">{team.name}</span>
                  <span className="block text-sm text-soft">
                    {team.memberCount} {team.memberCount === 1 ? "person" : "people"} ·{" "}
                    {team.videoCount} {team.videoCount === 1 ? "video" : "videos"}
                    {team.role === "owner" && " · You own it"}
                  </span>
                </span>
                <AvatarStack people={team.people} />
                <ArrowRight className="size-5 text-soft transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>

        <form onSubmit={create} className="mat mt-6 flex flex-wrap items-center gap-2 p-3">
          <label className="min-w-48 flex-1">
            <span className="sr-only">Team name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={initialTeams.length ? "Start another team" : "Name your first team"}
              maxLength={60}
              className="h-10 w-full rounded-xl border border-line bg-panel px-3 text-[0.9375rem] placeholder:text-soft"
            />
          </label>
          <Button type="submit" variant="solid" disabled={isBusy || !name.trim()}>
            <Plus /> {isBusy ? "Creating…" : "Create team"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-3 font-medium text-[#c4283a]">
            {error}
          </p>
        )}
      </main>
    </Room>
  );
}

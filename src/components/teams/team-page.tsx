"use client";

import { Check, Link2, LogOut, RefreshCw, Trash2, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { LibraryItem } from "@/components/library/library-list";
import { Avatar } from "@/components/ui/avatars";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Room } from "@/components/ui/room";
import { api, joinPath } from "@/lib/api";
import type { TeamView } from "@/lib/team";
import { copyText } from "@/lib/copy";
import { useTeam } from "./use-team";

/** One team: its shared videos, its people, and ways to bring more in. */
export function TeamPage({
  initial,
  myId,
  siteOrigin,
}: {
  initial: TeamView;
  myId: string;
  siteOrigin: string;
}) {
  const router = useRouter();
  const [team, setTeam] = useTeam(initial);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const isOwner = team.role === "owner";
  const joinUrl = `${siteOrigin}${joinPath(team.joinCode)}`;

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setError(null);
    setNote(null);
    try {
      await action();
      setTeam(await api.getTeam(team.id));
      if (done) setNote(done);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      return false;
    }
  };

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;
    const isSent = await run(
      () => api.invite(team.id, address),
      `${address} is invited. They'll see it when they sign in to Blimp with that email, or send them the join link.`,
    );
    if (isSent) setEmail("");
  };

  const copyLink = async () => {
    if (!(await copyText(joinUrl))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const [isLeaving, setIsLeaving] = useState(false);
  const leaveOrDelete = async () => {
    setIsLeaving(false);
    setError(null);
    try {
      if (isOwner) await api.deleteTeam(team.id);
      else await api.removeMember(team.id, myId);
      router.push("/teams");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  return (
    <Room
      actions={
        <ButtonLink href="/teams" variant="outline">
          All teams
        </ButtonLink>
      }
    >
      <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-6 pb-20 sm:px-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="team-name" className="min-w-0">
          <h1 id="team-name" className="display text-4xl sm:text-5xl">
            {team.name}
          </h1>
          <p className="mt-3 text-soft">
            Videos shared with the team. Anyone here can open one in Studio and edit it with you.
          </p>
          {team.recordings.length === 0 ? (
            <div className="mat mt-8 px-6 py-14 text-center">
              <p className="font-semibold">No videos yet</p>
              <p className="mx-auto mt-2 max-w-[42ch] text-soft">
                Open one of your videos and press Team at the top, then pick {team.name}.
              </p>
              <ButtonLink href="/library" variant="solid" className="mt-5">
                Go to your library
              </ButtonLink>
            </div>
          ) : (
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {team.recordings.map((recording, index) => (
                <LibraryItem
                  key={recording.id}
                  index={index}
                  recording={recording}
                  owner={recording.owner}
                />
              ))}
            </ul>
          )}
        </section>

        <aside className="grid content-start gap-4">
          <section aria-labelledby="people" className="mat p-4">
            <h2 id="people" className="font-semibold">
              People
            </h2>
            <ul className="mt-3 grid gap-2.5">
              {team.members.map((member) => (
                <li key={member.userId} className="flex items-center gap-3">
                  <Avatar person={member} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {member.name}
                      {member.userId === myId && " (you)"}
                    </span>
                    <span className="block truncate text-xs text-soft">
                      {member.role === "owner" ? "Owner" : (member.email ?? "Member")}
                    </span>
                  </span>
                  {isOwner && member.userId !== myId && (
                    <button
                      type="button"
                      aria-label={`Remove ${member.name}`}
                      title="Remove"
                      onClick={() => void run(() => api.removeMember(team.id, member.userId))}
                      className="grid size-8 place-items-center rounded-full text-soft hover:bg-hover hover:text-ink"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </li>
              ))}
              {team.invited.map((address) => (
                <li key={address} className="flex items-center gap-3">
                  <span className="grid size-[34px] place-items-center rounded-full border border-dashed border-soft/50 text-soft">
                    <UserPlus className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{address}</span>
                    <span className="block text-xs text-soft">Invited</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Cancel the invite for ${address}`}
                    title="Cancel invite"
                    onClick={() => void run(() => api.cancelInvite(team.id, address))}
                    className="grid size-8 place-items-center rounded-full text-soft hover:bg-hover hover:text-ink"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={invite} className="mt-4 flex gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Email to invite</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="h-10 w-full rounded-xl border border-line bg-panel px-3 text-sm placeholder:text-soft"
                />
              </label>
              <Button type="submit" variant="solid" disabled={!email.trim()}>
                Invite
              </Button>
            </form>
          </section>

          <section aria-labelledby="join-link" className="mat p-4">
            <h2 id="join-link" className="font-semibold">
              Join link
            </h2>
            <p className="mt-1 text-sm text-soft">Anyone signed in with this link can join.</p>
            <div className="mt-3 flex gap-2">
              <input
                readOnly
                value={joinUrl}
                aria-label="Join link"
                onFocus={(event) => event.target.select()}
                className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-hover px-3 text-sm text-soft"
              />
              <Button variant="solid" onClick={() => void copyLink()}>
                {copied ? <Check /> : <Link2 />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() =>
                  void run(() => api.resetJoinCode(team.id), "The old link no longer works.")
                }
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-soft hover:text-ink"
              >
                <RefreshCw className="size-3.5" /> Make a new link
              </button>
            )}
          </section>

          {(note || error) && (
            <p
              role={error ? "alert" : "status"}
              className={`rounded-xl px-3 py-2.5 text-sm ${error ? "bg-live/15 font-medium text-[#c4283a]" : "bg-accent/10"}`}
            >
              {error ?? note}
            </p>
          )}

          <button
            type="button"
            onClick={() => setIsLeaving(true)}
            className="inline-flex items-center gap-2 justify-self-start rounded-xl px-3 py-2 text-sm font-medium text-soft hover:bg-hover hover:text-[#c4283a]"
          >
            {isOwner ? <Trash2 className="size-4" /> : <LogOut className="size-4" />}
            {isOwner ? "Delete team" : "Leave team"}
          </button>
          <Modal
            open={isLeaving}
            onOpenChange={setIsLeaving}
            title={isOwner ? `Delete ${team.name}?` : `Leave ${team.name}?`}
            footer={
              <>
                <Button onClick={() => setIsLeaving(false)}>Stay</Button>
                <Button
                  onClick={() => void leaveOrDelete()}
                  className="bg-[#d92d43] text-white hover:bg-[#c4283a]"
                >
                  {isOwner ? "Delete team" : "Leave team"}
                </Button>
              </>
            }
          >
            <p className="text-soft">
              {isOwner
                ? "Its videos stay with their owners, but nobody else can edit them."
                : "Your videos leave the team with you."}
            </p>
          </Modal>
        </aside>
      </main>
    </Room>
  );
}

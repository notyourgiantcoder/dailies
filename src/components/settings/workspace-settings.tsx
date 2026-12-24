"use client";

import { ArrowRight, LogOut, Plus, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AvatarStack } from "@/components/ui/avatars";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { api } from "@/lib/api";
import type { TeamSummary, TeamView } from "@/lib/team";
import { FIELD, SettingsCard, SettingsHeading } from "./settings-frame";

/** A team's name, the other teams you're in, a new one, and leaving or deleting it. */
export function WorkspaceSettings({
  teams,
  team,
  myId,
}: {
  teams: TeamSummary[];
  team: TeamView | null;
  myId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const isOwner = team?.role === "owner";

  const rename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!team) return;
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    setError(null);
    setNote(null);
    try {
      await api.renameTeam(team.id, name);
      setNote("The team's name is saved.");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  const leaveOrDelete = async () => {
    if (!team) return;
    setIsLeaving(false);
    setLeaveError(null);
    try {
      if (isOwner) await api.deleteTeam(team.id);
      else await api.removeMember(team.id, myId);
      router.push("/settings/workspace");
      router.refresh();
    } catch (failure) {
      setLeaveError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  return (
    <>
      <SettingsHeading
        title="General"
        description="Teams share videos and edit them together in Studio. Videos stay in their owner's storage."
      >
        {team && <TeamPicker teams={teams} chosen={team.id} path="/settings/workspace" />}
      </SettingsHeading>

      {team ? (
        <>
          <SettingsCard
            title="Team name"
            description={
              isOwner ? "Everyone in the team sees it." : "Only the team's owner can change it."
            }
          >
            <form key={team.name} onSubmit={rename} className="flex flex-wrap gap-2">
              <label className="min-w-56 flex-1">
                <span className="sr-only">Team name</span>
                <input
                  name="name"
                  defaultValue={team.name}
                  readOnly={!isOwner}
                  required
                  maxLength={60}
                  className={FIELD}
                />
              </label>
              {isOwner && (
                <Button type="submit" variant="solid">
                  Save
                </Button>
              )}
            </form>
            {(note || error) && (
              <p
                role={error ? "alert" : "status"}
                className={`mt-3 rounded-xl px-3 py-2.5 text-sm ${error ? "bg-live/15 font-medium text-[#c4283a]" : "bg-accent/10"}`}
              >
                {error ?? note}
              </p>
            )}
          </SettingsCard>

          <SettingsCard>
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent [&_svg]:size-6">
                <Users />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">
                  {team.members.length} {team.members.length === 1 ? "person" : "people"} ·{" "}
                  {team.recordings.length} {team.recordings.length === 1 ? "video" : "videos"}
                </h2>
                <p className="text-sm text-soft">
                  See the team&apos;s videos, or who&apos;s in it.
                </p>
              </div>
              <AvatarStack people={team.members} />
              <div className="flex gap-2">
                <ButtonLink href={`/settings/members?team=${team.id}`} variant="outline">
                  Members
                </ButtonLink>
                <ButtonLink href={`/teams/${team.id}`} variant="outline">
                  Videos <ArrowRight />
                </ButtonLink>
              </div>
            </div>
          </SettingsCard>
        </>
      ) : (
        <SettingsCard>
          <p className="font-semibold">You&apos;re not in a team yet</p>
          <p className="mt-1 text-sm text-soft">
            Start one below, then invite people from Members. Invites people send you show up there
            too.
          </p>
        </SettingsCard>
      )}

      {teams.length > 1 && (
        <SettingsCard title="Your teams">
          <ul className="grid gap-1">
            {teams.map((each) => (
              <li key={each.id}>
                <Link
                  href={`/settings/workspace?team=${each.id}`}
                  aria-current={each.id === team?.id ? "true" : undefined}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-hover aria-[current=true]:bg-accent/8"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{each.name}</span>
                    <span className="block text-sm text-soft">
                      {each.memberCount} {each.memberCount === 1 ? "person" : "people"}
                      {each.role === "owner" && " · You own it"}
                    </span>
                  </span>
                  <AvatarStack people={each.people} most={3} size={28} />
                </Link>
              </li>
            ))}
          </ul>
        </SettingsCard>
      )}

      <NewTeam className="mt-6" />

      {team && (
        <SettingsCard className="border border-[#f3c5cb] !shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">{isOwner ? "Delete this team" : "Leave this team"}</h2>
              <p className="text-sm text-soft">
                {isOwner
                  ? "Videos stay with their owners, but nobody else can edit them."
                  : "Your videos leave the team with you."}
              </p>
            </div>
            <Button
              onClick={() => setIsLeaving(true)}
              className="text-[#c4283a] hover:!bg-[#fdecee]"
            >
              {isOwner ? <Trash2 /> : <LogOut />}
              {isOwner ? "Delete team" : "Leave team"}
            </Button>
          </div>
          {leaveError && (
            <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
              {leaveError}
            </p>
          )}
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
                ? "Its videos stay with their owners, but nobody else can edit them. This can't be undone."
                : "Your videos leave the team with you. Someone in it can invite you back."}
            </p>
          </Modal>
        </SettingsCard>
      )}
    </>
  );
}

/** Which team the page is about, when you're in more than one. */
export function TeamPicker({
  teams,
  chosen,
  path,
}: {
  teams: TeamSummary[];
  chosen: string;
  path: string;
}) {
  const router = useRouter();
  if (teams.length < 2) return null;
  return (
    <Select
      label="Team"
      value={chosen}
      onChange={(id) => router.push(`${path}?team=${id}`)}
      choices={teams.map((team) => ({
        value: team.id,
        label: team.name,
        detail: team.role === "owner" ? "You own it" : "Member",
      }))}
      className="w-56"
    />
  );
}

export function NewTeam({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    try {
      const { id } = await api.createTeam(name.trim());
      setName("");
      router.push(`/settings/members?team=${id}`);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className={`mat p-5 sm:p-6 ${className}`}>
      <h2 className="text-lg font-semibold">Start a team</h2>
      <p className="mt-1 text-sm text-soft">
        You&apos;ll own it, and can invite people straight away.
      </p>
      <form onSubmit={create} className="mt-4 flex flex-wrap gap-2">
        <label className="min-w-56 flex-1">
          <span className="sr-only">Team name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Team name"
            required
            maxLength={60}
            className={FIELD}
          />
        </label>
        <Button type="submit" variant="solid" disabled={isBusy}>
          <Plus /> {isBusy ? "Starting…" : "Start team"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}
    </section>
  );
}

"use client";

import { Check, Link2, Mail, Plus, RefreshCw, Search, UserPlus, Video, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Tabs } from "radix-ui";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import { useMyInvites, useTeam } from "@/components/teams/use-team";
import { Avatar } from "@/components/ui/avatars";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { api, joinPath } from "@/lib/api";
import { copyText } from "@/lib/copy";
import type { InviteView, TeamSummary, TeamView } from "@/lib/team";
import { FIELD, SettingsHeading } from "./settings-frame";
import { NewTeam, TeamPicker } from "./workspace-settings";

type Member = TeamView["members"][number];
type Sort = "name" | "videos";
type RoleFilter = "all" | "owner" | "member";

/** The people in a team: who's in, who's invited, and invites waiting for you. */
export function MembersSettings({
  teams,
  initial,
  initialRequests,
  myId,
  siteOrigin,
}: {
  teams: TeamSummary[];
  initial: TeamView | null;
  initialRequests: InviteView[];
  myId: string;
  siteOrigin: string;
}) {
  const router = useRouter();
  const [team, setTeam] = useTeam(initial);
  const [requests, forgetRequest] = useMyInvites(initialRequests);
  const [tab, setTab] = useState(initial ? "members" : "requests");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [role, setRole] = useState<RoleFilter>("all");
  const [isInviting, setIsInviting] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videosBy = useMemo(() => {
    const counts = new Map<string, number>();
    for (const recording of team?.recordings ?? []) {
      counts.set(recording.owner.userId, (counts.get(recording.owner.userId) ?? 0) + 1);
    }
    return counts;
  }, [team]);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return (team?.members ?? [])
      .filter((member) => role === "all" || member.role === role)
      .filter(
        (member) =>
          !words ||
          member.name.toLowerCase().includes(words) ||
          member.email?.toLowerCase().includes(words),
      )
      .toSorted((a, b) =>
        sort === "videos"
          ? (videosBy.get(b.userId) ?? 0) - (videosBy.get(a.userId) ?? 0) ||
            a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
      );
  }, [team, query, role, sort, videosBy]);

  /** Runs a change, then reads the team again so the list matches. */
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      if (team) setTeam(await api.getTeam(team.id));
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      return false;
    }
  };

  const answer = async (invite: InviteView, accept: boolean) => {
    setError(null);
    try {
      await api.answerInvite(invite.teamId, accept);
      forgetRequest(invite.teamId);
      if (accept) {
        router.push(`/settings/members?team=${invite.teamId}`);
        router.refresh();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    }
  };

  const isOwner = team?.role === "owner";
  const tabs = [
    ...(team
      ? [
          { id: "members", label: "Members", count: team.members.length },
          { id: "invites", label: "Invites", count: team.invited.length },
        ]
      : []),
    { id: "requests", label: "Requests", count: requests.length },
  ];

  return (
    <>
      <SettingsHeading
        title="Members"
        description={
          team ? (
            <>
              The people in <span className="font-medium text-ink">{team.name}</span>. Anyone in it
              can open the team&apos;s videos in Studio and edit them with you.
            </>
          ) : (
            "Start a team to share videos and edit them together. Invites to other teams show up here too."
          )
        }
      >
        {team && <TeamPicker teams={teams} chosen={team.id} path="/settings/members" />}
      </SettingsHeading>

      <Tabs.Root value={tab} onValueChange={setTab} className="mat mt-8 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs.List aria-label="People" className="flex gap-1 rounded-xl bg-hover p-1">
            {tabs.map(({ id, label, count }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-soft transition-colors hover:text-ink data-[state=active]:bg-panel data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_3px_rgb(42_29_92/0.15)]"
              >
                {label}
                {count > 0 && id !== "members" && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[0.6875rem] text-on-accent">
                    {count}
                  </span>
                )}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {team && (
            <Button variant="accent" onClick={() => setIsInviting(true)}>
              <Plus /> Invite
            </Button>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-live/15 px-3 py-2.5 text-sm font-medium text-[#c4283a]"
          >
            {error}
          </p>
        )}

        {team && (
          <Tabs.Content value="members" className="mt-4 outline-none">
            <div className="flex flex-wrap gap-2.5">
              <label className="relative min-w-52 flex-1">
                <span className="sr-only">Search by name or email</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soft" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name or email"
                  className={`${FIELD} pl-9`}
                />
              </label>
              <Select
                label="Sort by"
                value={sort}
                onChange={setSort}
                choices={[
                  { value: "name", label: "Name" },
                  { value: "videos", label: "Most videos" },
                ]}
                className="w-40"
              />
              <Select
                label="Role"
                value={role}
                onChange={setRole}
                choices={[
                  { value: "all", label: "All roles" },
                  { value: "owner", label: "Owner" },
                  { value: "member", label: "Member" },
                ]}
                className="w-36"
              />
            </div>
            <ul className="mt-3 grid">
              {shown.map((member) => {
                const videos = videosBy.get(member.userId) ?? 0;
                return (
                  <Row
                    key={member.userId}
                    picture={<Avatar person={member} size={40} />}
                    title={
                      <>
                        <span className="truncate">{member.name}</span>
                        {member.userId === myId && (
                          <span className="rounded-md bg-hover px-1.5 py-0.5 text-xs font-semibold">
                            You
                          </span>
                        )}
                      </>
                    }
                    detail={member.email ?? "Email hidden"}
                  >
                    <span
                      title={`${videos} ${videos === 1 ? "video" : "videos"} in this team`}
                      className="flex items-center gap-1.5 text-sm text-soft tabular-nums max-sm:hidden"
                    >
                      <Video className="size-4" /> {videos}
                    </span>
                    <span
                      className={`w-20 rounded-lg px-2.5 py-1 text-center text-sm font-medium ${member.role === "owner" ? "bg-accent/10 text-accent-strong" : "bg-hover"}`}
                    >
                      {member.role === "owner" ? "Owner" : "Member"}
                    </span>
                    {isOwner && member.userId !== myId ? (
                      <RowButton
                        label={`Remove ${member.name}`}
                        onClick={() => setRemoving(member)}
                      >
                        <X />
                      </RowButton>
                    ) : (
                      <span aria-hidden className="size-9" />
                    )}
                  </Row>
                );
              })}
              {shown.length === 0 && (
                <Empty>
                  {query || role !== "all" ? "Nobody matches that." : "Nobody's here yet."}
                </Empty>
              )}
            </ul>
          </Tabs.Content>
        )}

        {team && (
          <Tabs.Content value="invites" className="mt-4 outline-none">
            <ul className="grid">
              {team.invited.map((email) => (
                <Row
                  key={email}
                  picture={
                    <span className="grid size-10 place-items-center rounded-full border border-dashed border-soft/50 text-soft">
                      <Mail className="size-4" />
                    </span>
                  }
                  title={<span className="truncate">{email}</span>}
                  detail="Joins when they sign in to Blimp with this email"
                >
                  <RowButton
                    label={`Cancel the invite for ${email}`}
                    onClick={() => void run(() => api.cancelInvite(team.id, email))}
                  >
                    <X />
                  </RowButton>
                </Row>
              ))}
              {team.invited.length === 0 && (
                <Empty>
                  No invites waiting.{" "}
                  <button
                    type="button"
                    onClick={() => setIsInviting(true)}
                    className="font-semibold text-accent-strong hover:underline"
                  >
                    Invite someone
                  </button>
                </Empty>
              )}
            </ul>
          </Tabs.Content>
        )}

        <Tabs.Content value="requests" className="mt-4 outline-none">
          <ul className="grid">
            {requests.map((invite) => (
              <Row
                key={invite.teamId}
                picture={<Avatar person={invite.invitedBy} size={40} />}
                title={<span className="truncate">{invite.teamName}</span>}
                detail={`${invite.invitedBy.name} invited you`}
              >
                <Button onClick={() => void answer(invite, false)}>Decline</Button>
                <Button variant="solid" onClick={() => void answer(invite, true)}>
                  Join
                </Button>
              </Row>
            ))}
            {requests.length === 0 && <Empty>No invites for you right now.</Empty>}
          </ul>
        </Tabs.Content>
      </Tabs.Root>

      {!team && <NewTeam className="mt-6" />}

      {team && (
        <InviteDialog
          open={isInviting}
          onOpenChange={setIsInviting}
          team={team}
          joinUrl={`${siteOrigin}${joinPath(team.joinCode)}`}
          onInvite={async (email) => {
            const isSent = await run(() => api.invite(team.id, email));
            if (isSent) setTab("invites");
            return isSent;
          }}
          onNewLink={() => run(() => api.resetJoinCode(team.id))}
          error={error}
        />
      )}

      <Modal
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.name ?? ""}?`}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>Keep them</Button>
            <Button
              className="bg-[#d92d43] text-white hover:bg-[#c4283a]"
              onClick={() => {
                const member = removing;
                setRemoving(null);
                if (team && member) void run(() => api.removeMember(team.id, member.userId));
              }}
            >
              Remove
            </Button>
          </>
        }
      >
        <p className="text-soft">
          Their videos leave the team with them, and they can&apos;t edit the team&apos;s videos any
          more. You can invite them back.
        </p>
      </Modal>
    </>
  );
}

function Row({
  picture,
  title,
  detail,
  children,
}: {
  picture: ReactNode;
  title: ReactNode;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
      {picture}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-medium">{title}</span>
        <span className="block truncate text-sm text-soft">{detail}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2 sm:gap-3">{children}</span>
    </li>
  );
}

function RowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-lg text-soft transition-colors hover:bg-[#fdecee] hover:text-[#c4283a] [&_svg]:size-[1.125rem]"
    >
      {children}
    </button>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-xl bg-hover/60 px-4 py-8 text-center text-sm text-soft">{children}</li>
  );
}

/** Invite by email, or hand out the link that lets anyone signed in join. */
function InviteDialog({
  open,
  onOpenChange,
  team,
  joinUrl,
  onInvite,
  onNewLink,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: TeamView;
  joinUrl: string;
  onInvite: (email: string) => Promise<boolean>;
  onNewLink: () => Promise<unknown>;
  error: string | null;
}) {
  const [email, setEmail] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    setSentTo(null);
    const address = email.trim();
    if (await onInvite(address)) {
      setSentTo(address);
      setEmail("");
    }
    setIsBusy(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setSentTo(null);
      }}
      title={`Invite people to ${team.name}`}
      description="They'll be able to open the team's videos in Studio and edit them with you."
      width="30rem"
    >
      <form onSubmit={send} className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            autoComplete="off"
            className={FIELD}
          />
        </label>
        <Button type="submit" variant="solid" disabled={isBusy}>
          <UserPlus /> {isBusy ? "Inviting…" : "Invite"}
        </Button>
      </form>
      {sentTo && !error && (
        <p role="status" className="mt-3 rounded-xl bg-accent/10 px-3 py-2.5 text-sm">
          {sentTo} is invited. They&apos;ll see it when they sign in to Blimp with that email.
        </p>
      )}
      {error && open && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-line pt-5">
        <p className="font-semibold">Or share a join link</p>
        <p className="mt-0.5 text-sm text-soft">Anyone signed in with it can join.</p>
        <div className="mt-3 flex gap-2">
          <input
            readOnly
            value={joinUrl}
            aria-label="Join link"
            onFocus={(event) => event.target.select()}
            className={`${FIELD} text-sm`}
          />
          <Button
            variant="outline"
            onClick={async () => {
              if (!(await copyText(joinUrl))) return;
              setCopied(true);
              setTimeout(() => setCopied(false), 2200);
            }}
          >
            {copied ? <Check /> : <Link2 />} {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        {team.role === "owner" && (
          <button
            type="button"
            onClick={() => void onNewLink()}
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-soft hover:text-ink"
          >
            <RefreshCw className="size-3.5" /> Make a new link, so the old one stops working
          </button>
        )}
      </div>
    </Modal>
  );
}

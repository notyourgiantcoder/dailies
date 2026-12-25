import "server-only";
import { createHash } from "node:crypto";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { customAlphabet, nanoid } from "nanoid";
import { type Edit, readEdit } from "@/lib/edit";
import type { FreshTeam } from "@/lib/fresh";
import {
  colorFor,
  type InviteView,
  type LiveState,
  type Person,
  type Presence,
  type TeamRole,
  type TeamSummary,
  type TeamView,
  type VideoAccess,
} from "@/lib/team";
import { HttpError } from "./http";
import { requireOwnerId } from "./owner";
import { toPublic } from "./recordings";
import { store, type StoredRecording } from "./store";

/**
 * Teams share a library: each member can open the team's videos in Studio and change how
 * they look. The files stay in their owner's storage, and only the owner can delete a video,
 * rename it or take it out of the team.
 */

type StoredTeam = {
  id: string;
  name: string;
  createdAt: string;
  members: { userId: string; role: TeamRole; joinedAt: string }[];
  invites: { email: string; invitedBy: string; createdAt: string }[];
  joinCode: string;
  recordingIds: string[];
};
type IdList = { ids: string[] };
type PresenceDoc = Record<string, { seenAt: number; person: Person }>;

const MOST_TEAMS = 20;
const MOST_MEMBERS = 50;
/** Someone who hasn't been heard from in this long has closed the editor. */
const AWAY_MS = 15_000;
/** Saving "still here" less often than every poll keeps the writes down. */
const HEARTBEAT_MS = 8_000;

const teamDoc = (id: string) => `teams/${id}`;
const membershipDoc = (userId: string) => `members/${userId}`;
const joinDoc = (code: string) => `joins/${code}`;
const presenceDoc = (recordingId: string) => `presence/${recordingId}`;
/** Emails are kept only as a hash in the index, so its file names give nothing away. */
const inviteDoc = (email: string) =>
  `invites/${createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32)}`;
const newJoinCode = customAlphabet("abcdefghjkmnpqrstuvwxyz23456789", 12);
const isTeamId = (id: string) => /^[\w-]{10}$/.test(id);

const addId = (list: IdList | null, id: string): IdList => ({
  ids: [...new Set([...(list?.ids ?? []), id])],
});
const dropId = (list: IdList | null, id: string): IdList | null => {
  const ids = (list?.ids ?? []).filter((each) => each !== id);
  return ids.length ? { ids } : null;
};

async function findTeam(id: string) {
  return isTeamId(id) ? store.readDoc<StoredTeam>(teamDoc(id)) : null;
}

async function teamForMember(id: string, userId: string) {
  const team = await findTeam(id);
  const member = team?.members.find((each) => each.userId === userId);
  if (!team || !member) throw new HttpError(404, "There's no such team, or you're not in it.");
  return { team, role: member.role };
}

/** Changes a team, refusing if it's gone or the change no longer makes sense. */
async function changeTeam(id: string, change: (team: StoredTeam) => StoredTeam) {
  const changed = await store.changeDoc<StoredTeam>(teamDoc(id), (team) => {
    if (!team) throw new HttpError(404, "That team doesn't exist any more.");
    return change(team);
  });
  return changed!;
}

/* People */

function toPerson(user: {
  id: string;
  fullName: string | null;
  username: string | null;
  imageUrl: string;
  primaryEmailAddress?: { emailAddress: string } | null;
}): Person {
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  return {
    userId: user.id,
    name: user.fullName || user.username || email.split("@")[0] || "Someone",
    imageUrl: user.imageUrl || null,
  };
}

/** Names and pictures from Clerk, for a handful of people at a time. */
async function peopleById(userIds: string[]) {
  const unique = [...new Set(userIds)];
  const found = new Map<string, Person & { email: string | null }>();
  if (unique.length === 0) return found;
  const client = await clerkClient();
  const { data } = await client.users.getUserList({ userId: unique, limit: 100 });
  for (const user of data) {
    found.set(user.id, {
      ...toPerson(user),
      email: user.primaryEmailAddress?.emailAddress ?? null,
    });
  }
  return found;
}

const unknownPerson = (userId: string): Person => ({ userId, name: "Someone", imageUrl: null });

async function me() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in to Blimp first.");
  return {
    person: toPerson(user),
    emails: user.emailAddresses.map((address) => address.emailAddress.toLowerCase()),
  };
}

/* Teams */

export async function listMyTeams(): Promise<TeamSummary[]> {
  const userId = await requireOwnerId();
  const ids = (await store.readDoc<IdList>(membershipDoc(userId)))?.ids ?? [];
  const teams = (await Promise.all(ids.map(findTeam))).filter(
    (team): team is StoredTeam => team !== null && team.members.some((m) => m.userId === userId),
  );
  const people = await peopleById(
    teams.flatMap((team) => team.members.slice(0, 5).map((m) => m.userId)),
  );
  return teams.map((team) => ({
    id: team.id,
    name: team.name,
    role: team.members.find((member) => member.userId === userId)!.role,
    people: team.members
      .slice(0, 5)
      .map((member) => people.get(member.userId) ?? unknownPerson(member.userId)),
    memberCount: team.members.length,
    videoCount: team.recordingIds.length,
  }));
}

export async function createTeam(name: string) {
  const userId = await requireOwnerId();
  const mine = (await store.readDoc<IdList>(membershipDoc(userId)))?.ids ?? [];
  if (mine.length >= MOST_TEAMS)
    throw new HttpError(409, `You can be in ${MOST_TEAMS} teams at most.`);
  const now = new Date().toISOString();
  const team: StoredTeam = {
    id: nanoid(10),
    name,
    createdAt: now,
    members: [{ userId, role: "owner", joinedAt: now }],
    invites: [],
    joinCode: newJoinCode(),
    recordingIds: [],
  };
  await store.changeDoc<StoredTeam>(teamDoc(team.id), () => team);
  await store.changeDoc<{ teamId: string }>(joinDoc(team.joinCode), () => ({ teamId: team.id }));
  await store.changeDoc<IdList>(membershipDoc(userId), (list) => addId(list, team.id));
  return { id: team.id };
}

export async function getTeam(id: string): Promise<TeamView> {
  const userId = await requireOwnerId();
  const { team, role } = await teamForMember(id, userId);
  const recordings = (await Promise.all(team.recordingIds.map((each) => store.findRecording(each))))
    .filter((recording): recording is StoredRecording => recording?.teamId === team.id)
    .filter((recording) => recording.status === "ready");
  const people = await peopleById([
    ...team.members.map((member) => member.userId),
    ...recordings.map((recording) => recording.ownerId),
  ]);
  return {
    id: team.id,
    name: team.name,
    role,
    joinCode: team.joinCode,
    members: team.members.map((member) => ({
      ...(people.get(member.userId) ?? { ...unknownPerson(member.userId), email: null }),
      role: member.role,
    })),
    invited: team.invites.map((invite) => invite.email),
    recordings: recordings
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((recording) => ({
        ...toPublic(recording),
        owner: people.get(recording.ownerId) ?? unknownPerson(recording.ownerId),
      })),
  };
}

export async function renameTeam(id: string, name: string) {
  const userId = await requireOwnerId();
  const { role } = await teamForMember(id, userId);
  if (role !== "owner") throw new HttpError(403, "Only the team's owner can rename it.");
  await changeTeam(id, (team) => ({ ...team, name }));
}

/** Any member can invite. The invite waits until someone signs in with that email. */
export async function inviteToTeam(id: string, rawEmail: string) {
  const userId = await requireOwnerId();
  const { team } = await teamForMember(id, userId);
  const email = rawEmail.trim().toLowerCase();
  if (team.members.length + team.invites.length >= MOST_MEMBERS) {
    throw new HttpError(409, `A team can have ${MOST_MEMBERS} people at most.`);
  }
  const people = await peopleById(team.members.map((member) => member.userId));
  if ([...people.values()].some((person) => person.email?.toLowerCase() === email)) {
    throw new HttpError(409, "They're already in this team.");
  }
  await changeTeam(id, (current) =>
    current.invites.some((invite) => invite.email === email)
      ? current
      : {
          ...current,
          invites: [
            ...current.invites,
            { email, invitedBy: userId, createdAt: new Date().toISOString() },
          ],
        },
  );
  await store.changeDoc<IdList>(inviteDoc(email), (list) => addId(list, id));
}

export async function cancelInvite(id: string, rawEmail: string) {
  const userId = await requireOwnerId();
  await teamForMember(id, userId);
  const email = rawEmail.trim().toLowerCase();
  await changeTeam(id, (team) => ({
    ...team,
    invites: team.invites.filter((invite) => invite.email !== email),
  }));
  await store.changeDoc<IdList>(inviteDoc(email), (list) => dropId(list, id));
}

/** Invites waiting for any of the signed-in person's email addresses. */
export async function myInvites(): Promise<InviteView[]> {
  const { emails } = await me();
  const found: { team: StoredTeam; invitedBy: string }[] = [];
  for (const email of emails) {
    const ids = (await store.readDoc<IdList>(inviteDoc(email)))?.ids ?? [];
    for (const id of ids) {
      const team = await findTeam(id);
      const invite = team?.invites.find((each) => each.email === email);
      if (team && invite && !found.some((each) => each.team.id === id)) {
        found.push({ team, invitedBy: invite.invitedBy });
      }
    }
  }
  const people = await peopleById(found.map((each) => each.invitedBy));
  return found.map(({ team, invitedBy }) => ({
    teamId: team.id,
    teamName: team.name,
    invitedBy: people.get(invitedBy) ?? unknownPerson(invitedBy),
  }));
}

async function addMember(teamId: string, userId: string) {
  await changeTeam(teamId, (team) => {
    if (team.members.some((member) => member.userId === userId)) return team;
    if (team.members.length >= MOST_MEMBERS) {
      throw new HttpError(409, "This team is full.");
    }
    return {
      ...team,
      members: [...team.members, { userId, role: "member", joinedAt: new Date().toISOString() }],
    };
  });
  await store.changeDoc<IdList>(membershipDoc(userId), (list) => addId(list, teamId));
}

/** Accepting or declining both use up the invite, for every address the person has. */
async function spendInvite(teamId: string, emails: string[]) {
  await changeTeam(teamId, (team) => ({
    ...team,
    invites: team.invites.filter((invite) => !emails.includes(invite.email)),
  }));
  for (const email of emails)
    await store.changeDoc<IdList>(inviteDoc(email), (list) => dropId(list, teamId));
}

export async function answerInvite(teamId: string, accept: boolean) {
  const userId = await requireOwnerId();
  const { emails } = await me();
  const team = await findTeam(teamId);
  if (!team || !team.invites.some((invite) => emails.includes(invite.email))) {
    throw new HttpError(404, "That invite isn't there any more.");
  }
  if (accept) await addMember(teamId, userId);
  await spendInvite(teamId, emails);
}

/** Who a join link belongs to, for the page that asks "Join this team?". */
export async function teamForJoinCode(code: string) {
  if (!/^[a-z0-9]{12}$/.test(code)) return null;
  const found = await store.readDoc<{ teamId: string }>(joinDoc(code));
  const team = found && (await findTeam(found.teamId));
  if (!team || team.joinCode !== code) return null;
  const people = await peopleById(team.members.slice(0, 5).map((member) => member.userId));
  return {
    id: team.id,
    name: team.name,
    memberCount: team.members.length,
    people: [...people.values()].map(({ userId, name, imageUrl }) => ({ userId, name, imageUrl })),
  };
}

export async function joinWithCode(code: string) {
  const userId = await requireOwnerId();
  const team = await teamForJoinCode(code);
  if (!team) throw new HttpError(404, "That join link has expired. Ask for a new one.");
  await addMember(team.id, userId);
  const { emails } = await me().catch(() => ({ emails: [] as string[] }));
  if (emails.length) await spendInvite(team.id, emails).catch(() => undefined);
  return { id: team.id };
}

/** Makes a new join link. The old one stops working. */
export async function resetJoinCode(id: string) {
  const userId = await requireOwnerId();
  const { team, role } = await teamForMember(id, userId);
  if (role !== "owner") throw new HttpError(403, "Only the team's owner can change the link.");
  const code = newJoinCode();
  await store.changeDoc<{ teamId: string }>(joinDoc(code), () => ({ teamId: id }));
  await changeTeam(id, (current) => ({ ...current, joinCode: code }));
  await store.changeDoc(joinDoc(team.joinCode), () => null);
  return { joinCode: code };
}

/** The owner can remove anyone; anyone else can only leave. An owner deletes instead. */
export async function removeMember(id: string, memberId: string) {
  const userId = await requireOwnerId();
  const { role } = await teamForMember(id, userId);
  if (memberId !== userId && role !== "owner") {
    throw new HttpError(403, "Only the team's owner can remove people.");
  }
  if (memberId === userId && role === "owner") {
    throw new HttpError(409, "You own this team. Delete it instead, or it would have no owner.");
  }
  const changed = await changeTeam(id, (team) => ({
    ...team,
    members: team.members.filter((member) => member.userId !== memberId),
  }));
  await store.changeDoc<IdList>(membershipDoc(memberId), (list) => dropId(list, id));
  // Their videos leave with them: the team could no longer open the files.
  for (const recordingId of changed.recordingIds) {
    const recording = await store.findRecording(recordingId);
    if (recording?.ownerId === memberId) await setTeam(recording, null);
  }
}

export async function deleteTeam(id: string) {
  const userId = await requireOwnerId();
  const { team, role } = await teamForMember(id, userId);
  if (role !== "owner") throw new HttpError(403, "Only the team's owner can delete it.");
  for (const recordingId of team.recordingIds) {
    const recording = await store.findRecording(recordingId);
    if (recording?.teamId === id) await store.updateRecording(recordingId, { teamId: undefined });
  }
  for (const member of team.members) {
    await store.changeDoc<IdList>(membershipDoc(member.userId), (list) => dropId(list, id));
  }
  for (const invite of team.invites) {
    await store.changeDoc<IdList>(inviteDoc(invite.email), (list) => dropId(list, id));
  }
  await store.changeDoc(joinDoc(team.joinCode), () => null);
  await store.changeDoc(teamDoc(id), () => null);
}

/* Videos in teams */

async function setTeam(recording: StoredRecording, teamId: string | null) {
  const before = recording.teamId;
  if (before && before !== teamId) {
    await store
      .changeDoc<StoredTeam>(teamDoc(before), (team) =>
        team
          ? { ...team, recordingIds: team.recordingIds.filter((each) => each !== recording.id) }
          : null,
      )
      .catch(() => undefined);
  }
  if (teamId) {
    await changeTeam(teamId, (team) => ({
      ...team,
      recordingIds: [...new Set([recording.id, ...team.recordingIds])],
    }));
  }
  await store.updateRecording(recording.id, { teamId: teamId ?? undefined });
}

/** Puts a video in one of its owner's teams, or takes it out with null. */
export async function shareWithTeam(recordingId: string, teamId: string | null) {
  const userId = await requireOwnerId();
  const recording = await store.findRecording(recordingId);
  if (!recording || recording.ownerId !== userId) {
    throw new HttpError(403, "Only the person who recorded this can share it with a team.");
  }
  if (teamId) await teamForMember(teamId, userId);
  await setTeam(recording, teamId);
}

/** True for the owner, and for members of the team it's shared with. */
export async function canEdit(recording: StoredRecording, userId: string | null) {
  if (!userId) return false;
  if (recording.ownerId === userId) return true;
  if (!recording.teamId) return false;
  const team = await findTeam(recording.teamId);
  return Boolean(team?.members.some((member) => member.userId === userId));
}

export async function teamNameOf(recording: StoredRecording) {
  if (!recording.teamId) return null;
  return (await findTeam(recording.teamId))?.name ?? null;
}

/** The person who made a video, as its viewers see them: name and picture, no email. */
export async function ownerOf(recording: StoredRecording): Promise<Person> {
  const found = (await peopleById([recording.ownerId])).get(recording.ownerId);
  if (!found) return unknownPerson(recording.ownerId);
  return { userId: found.userId, name: found.name, imageUrl: found.imageUrl };
}

async function findEditable(recordingId: string) {
  const userId = await requireOwnerId();
  const recording = await store.findRecording(recordingId);
  if (!recording || !(await canEdit(recording, userId))) {
    throw new HttpError(403, "Only the person who recorded this, or their team, can see this.");
  }
  return { userId, recording };
}

/** For the share window: the owner, and the team the video is shared with. */
export async function accessFor(recordingId: string): Promise<VideoAccess> {
  const { recording } = await findEditable(recordingId);
  return viewAccess(recording, recording.teamId ? await findTeam(recording.teamId) : null);
}

async function viewAccess(
  recording: StoredRecording,
  team: StoredTeam | null,
): Promise<VideoAccess> {
  const people = await peopleById([
    recording.ownerId,
    ...(team?.members.map((member) => member.userId) ?? []),
  ]);
  return {
    owner: people.get(recording.ownerId) ?? { ...unknownPerson(recording.ownerId), email: null },
    team: team && {
      id: team.id,
      name: team.name,
      members: team.members.map((member) => ({
        ...(people.get(member.userId) ?? { ...unknownPerson(member.userId), email: null }),
        role: member.role,
      })),
      invited: team.invites.map((invite) => invite.email),
    },
  };
}

/** Changes whenever the team does: its name, its people, its invites or its videos. */
const keyOf = (team: StoredTeam | null) =>
  createHash("sha256").update(JSON.stringify(team)).digest("hex").slice(0, 24);

/** Who can edit a video, sent only if that changed since `seenKey`. Viewers aren't told. */
export async function freshAccess(
  recording: StoredRecording,
  userId: string | null,
  seenKey: string,
): Promise<{ canEdit: boolean; accessKey: string | null; access?: VideoAccess }> {
  const team = userId && recording.teamId ? await findTeam(recording.teamId) : null;
  const canEdit =
    userId !== null &&
    (recording.ownerId === userId || Boolean(team?.members.some((m) => m.userId === userId)));
  if (!canEdit) return { canEdit, accessKey: null };
  const accessKey = keyOf(team);
  if (accessKey === seenKey) return { canEdit, accessKey };
  return { canEdit, accessKey, access: await viewAccess(recording, team) };
}

/** A team for its open page, sent only if it changed since `seenKey`. */
export async function freshTeam(id: string, seenKey: string): Promise<FreshTeam> {
  const { team } = await teamForMember(id, await requireOwnerId());
  const key = keyOf(team);
  return key === seenKey ? { key } : { key, team: await getTeam(id) };
}

/**
 * Invites someone to edit a video with you. It goes through the video's team, and a video
 * that isn't in one yet gets a team of its own, named after it.
 */
export async function inviteToVideo(recordingId: string, email: string) {
  const { userId, recording } = await findEditable(recordingId);
  let teamId = recording.teamId && (await findTeam(recording.teamId)) ? recording.teamId : null;
  if (!teamId) {
    if (recording.ownerId !== userId) {
      throw new HttpError(403, "Only the person who recorded this can invite people to it.");
    }
    teamId = (await createTeam(recording.title.slice(0, 60))).id;
    await setTeam(recording, teamId);
  }
  await inviteToTeam(teamId, email);
  return accessFor(recordingId);
}

export async function cancelVideoInvite(recordingId: string, email: string) {
  const { recording } = await findEditable(recordingId);
  if (recording.teamId) await cancelInvite(recording.teamId, email);
  return accessFor(recordingId);
}

/* Editing together */

/**
 * Saves an edit as the next version, so everyone else's editor can tell it's new. Returns
 * that version, which the saver's own editor then knows it already has.
 */
export async function saveEdit(recording: StoredRecording, edit: Edit, userId: string) {
  const changed = await store.changeRecording(recording.id, (current) => ({
    ...current,
    edit,
    editVersion: (current.editVersion ?? 0) + 1,
    editedBy: userId,
    // The old preview could show something this edit has just hidden.
    posterVersion: current.kind === "screenshot" ? current.posterVersion : undefined,
  }));
  return changed?.editVersion ?? 0;
}

/** Says "still here", and hears who else is, and whether the edit has moved on. */
export async function checkIn(
  recording: StoredRecording,
  userId: string,
  since: number,
): Promise<LiveState> {
  const now = Date.now();
  const doc = await store.readDoc<PresenceDoc>(presenceDoc(recording.id));
  const mine = doc?.[userId];
  let present = doc ?? {};
  if (!mine || now - mine.seenAt > HEARTBEAT_MS) {
    const { person } = mine ? { person: mine.person } : await me();
    present =
      (await store.changeDoc<PresenceDoc>(presenceDoc(recording.id), (current) => {
        const kept = Object.fromEntries(
          Object.entries(current ?? {}).filter(([, entry]) => now - entry.seenAt < AWAY_MS),
        );
        return { ...kept, [userId]: { seenAt: now, person } };
      })) ?? {};
  }
  const people: Presence[] = Object.entries(present)
    .filter(([id, entry]) => id !== userId && now - entry.seenAt < AWAY_MS)
    .map(([, entry]) => ({ ...entry.person, color: colorFor(entry.person.userId) }));

  const editVersion = recording.editVersion ?? 0;
  if (editVersion <= since) return { people, editVersion };
  const { editedBy } = recording;
  const by = editedBy
    ? (present[editedBy]?.person ?? (await peopleById([editedBy])).get(editedBy) ?? null)
    : null;
  return {
    people,
    editVersion,
    change: {
      edit: readEdit(recording.edit, recording.durationMs),
      by: by && { userId: by.userId, name: by.name, imageUrl: by.imageUrl },
    },
  };
}

/** Leaving the editor: gone from everyone's avatars straight away. */
export async function checkOut(recordingId: string, userId: string) {
  await store.changeDoc<PresenceDoc>(presenceDoc(recordingId), (current) => {
    if (!current?.[userId]) return current;
    const rest = Object.fromEntries(Object.entries(current).filter(([id]) => id !== userId));
    return Object.keys(rest).length ? rest : null;
  });
}

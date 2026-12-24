import { z } from "zod";
import type { Recording } from "./recording";

/** Teams: people who share a library and edit each other's videos together. */

export const teamNameSchema = z.string().trim().min(1, "Give the team a name.").max(60);
export const inviteSchema = z.object({ email: z.email("That doesn't look like an email.") });

export type TeamRole = "owner" | "member";

/** Someone, as other people see them. Their email shows only to their teammates. */
export type Person = { userId: string; name: string; imageUrl: string | null };

export type TeamSummary = {
  id: string;
  name: string;
  role: TeamRole;
  people: Person[];
  memberCount: number;
  videoCount: number;
};

export type TeamView = {
  id: string;
  name: string;
  role: TeamRole;
  /** The end of the join link. Anyone with it can join, so it can be changed. */
  joinCode: string;
  members: (Person & { role: TeamRole; email: string | null })[];
  /** Emails invited who haven't joined yet. */
  invited: string[];
  recordings: (Recording & { owner: Person })[];
};

/** Who can reach a video: its owner, and the team it's shared with, if any. */
export type VideoAccess = {
  owner: Person & { email: string | null };
  team: {
    id: string;
    name: string;
    members: (Person & { role: TeamRole; email: string | null })[];
    /** Emails invited who haven't joined yet. */
    invited: string[];
  } | null;
};

export type InviteView = { teamId: string; teamName: string; invitedBy: Person };

/** Someone with a video open in Studio right now. */
export type Presence = Person & { color: string };

/** What an open editor hears back each few seconds. */
export type LiveState = {
  /** Who else has it open. */
  people: Presence[];
  editVersion: number;
  /** Sent only when someone else saved since `since`. */
  change?: { edit: Recording["edit"]; by: Person | null };
};

/** Each person keeps one colour, so their avatar ring is recognisable. */
const COLORS = ["#e8590c", "#0c8599", "#2f9e44", "#c2255c", "#1971c2", "#9c36b5", "#f08c00"];
export function colorFor(userId: string) {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("") || "?";

/** The team settings show: the one asked for, else the first you own, else the first. */
export function chooseTeam<T extends { id: string; role: TeamRole }>(teams: T[], wanted?: string) {
  return (
    teams.find((team) => team.id === wanted) ??
    teams.find((team) => team.role === "owner") ??
    teams[0] ??
    null
  );
}

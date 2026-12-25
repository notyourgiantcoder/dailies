import { beforeEach, describe, expect, it, vi } from "vitest";
import { addedReactions, mergeComments, seenSchema } from "@/lib/fresh";
import type { Comment } from "@/lib/recording";
import type { StoredRecording } from "@/server/store";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const recordings = new Map<string, StoredRecording>();
const docs = new Map<string, unknown>();
const comments: Comment[] = [];
vi.mock("@/server/store", () => ({
  store: {
    findRecording: async (id: string) => recordings.get(id) ?? null,
    listComments: async () => [...comments],
    readDoc: async (name: string) => docs.get(name) ?? null,
  },
}));

let visitor: string | null = null;
vi.mock("@/server/owner", () => ({
  getOwnerId: async () => visitor,
  requireOwnerId: async () => visitor,
}));

const getUserList = vi.fn(async ({ userId }: { userId: string[] }) => ({
  data: userId.map((id) => ({
    id,
    fullName: id,
    username: null,
    imageUrl: "",
    primaryEmailAddress: { emailAddress: `${id}@example.com` },
  })),
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUserList } }),
  currentUser: async () => null,
}));

const { freshVideo } = await import("@/server/recordings");
const { freshTeam } = await import("@/server/teams");

const VIDEO = "abcdefghijkl";
const TEAM = "team567890";
const comment = (id: string, atMs: number): Comment => ({
  id,
  atMs,
  author: "Ana",
  body: "Hi",
  createdAt: "2026-12-25T00:00:00.000Z",
});
const member = (userId: string, role = "member") => ({ userId, role, joinedAt: "" });
const setTeam = (members: object[], invites: object[] = []) =>
  docs.set(`teams/${TEAM}`, {
    id: TEAM,
    name: "Demo",
    createdAt: "",
    members,
    invites,
    joinCode: "",
    recordingIds: [],
  });
const nothingSeen = seenSchema.parse({});

beforeEach(() => {
  visitor = null;
  comments.length = 0;
  docs.clear();
  getUserList.mockClear();
  recordings.set(VIDEO, {
    id: VIDEO,
    ownerId: "owner",
    teamId: TEAM,
    status: "ready",
    title: "Video",
    tracks: {},
  } as unknown as StoredRecording);
  setTeam([member("owner", "owner")], [{ email: "bo@example.com", invitedBy: "owner" }]);
});

describe("an open video page", () => {
  it("hears about a new comment, and nothing once it has it", async () => {
    comments.push(comment("a", 10));
    expect((await freshVideo(VIDEO, nothingSeen)).comments).toHaveLength(1);
    expect((await freshVideo(VIDEO, { ...nothingSeen, comments: 1 })).comments).toBeUndefined();
  });

  it("hears about new reactions", async () => {
    docs.set(`reactions/${VIDEO}`, { items: [{ emoji: "🔥", atMs: 5, at: "" }] });
    expect((await freshVideo(VIDEO, nothingSeen)).reactions).toEqual([{ emoji: "🔥", atMs: 5 }]);
  });

  it("never tells someone watching who can edit, or what's turned off", async () => {
    comments.push(comment("a", 10));
    recordings.get(VIDEO)!.viewer = { comments: false } as StoredRecording["viewer"];
    const fresh = await freshVideo(VIDEO, nothingSeen);
    expect(fresh).toMatchObject({ canEdit: false, accessKey: null });
    expect(fresh.access).toBeUndefined();
    expect(fresh.comments).toBeUndefined();
  });

  it("tells the owner when an invited person joins, and looks people up only then", async () => {
    visitor = "owner";
    const first = await freshVideo(VIDEO, nothingSeen);
    expect(first.access?.team?.invited).toEqual(["bo@example.com"]);

    const seen = { ...nothingSeen, people: first.accessKey! };
    expect((await freshVideo(VIDEO, seen)).access).toBeUndefined();
    expect(getUserList).toHaveBeenCalledTimes(1);

    setTeam([member("owner", "owner"), member("bo")]);
    const joined = await freshVideo(VIDEO, seen);
    expect(joined.access?.team?.members.map(({ userId }) => userId)).toEqual(["owner", "bo"]);
    expect(joined.access?.team?.invited).toEqual([]);
  });

  it("tells someone watching once they can edit", async () => {
    visitor = "bo";
    expect((await freshVideo(VIDEO, nothingSeen)).canEdit).toBe(false);
    setTeam([member("owner", "owner"), member("bo")]);
    expect((await freshVideo(VIDEO, nothingSeen)).canEdit).toBe(true);
  });
});

describe("an open team page", () => {
  it("gets the team again only when it changed", async () => {
    visitor = "owner";
    const first = await freshTeam(TEAM, "");
    expect(first.team?.members).toHaveLength(1);
    expect((await freshTeam(TEAM, first.key)).team).toBeUndefined();
    setTeam([member("owner", "owner"), member("bo")]);
    expect((await freshTeam(TEAM, first.key)).team?.members).toHaveLength(2);
  });

  it("is closed to people outside the team", async () => {
    visitor = "stranger";
    await expect(freshTeam(TEAM, "")).rejects.toThrow();
  });
});

describe("merging", () => {
  it("adds comments once, in the video's order", () => {
    const current = [comment("b", 20)];
    const merged = mergeComments(current, [comment("a", 10), comment("b", 20)]);
    expect(merged.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(mergeComments(merged, [comment("a", 10)])).toBe(merged);
  });

  it("finds the reactions other people added, even identical ones", () => {
    const fire = { emoji: "🔥", atMs: 5 };
    expect(addedReactions([fire], [fire, { ...fire }])).toEqual([fire]);
    expect(addedReactions([fire], [fire])).toEqual([]);
  });
});

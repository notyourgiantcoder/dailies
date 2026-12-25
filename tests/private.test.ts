import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_EDIT, NO_EFFECTS } from "@/lib/edit";
import { createCommentSchema } from "@/lib/recording";
import { isNewer, issueUrl } from "@/lib/version";
import type { StoredRecording } from "@/server/store";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const bucket = {
  open: async () => new Response("bytes"),
  startUpload: async () => "upload",
  playbackUrl: async (key: string) => `https://bucket.test/${key}`,
};
vi.mock("@/server/accounts", () => ({
  storageFor: async () => bucket,
  activeStorage: async () => ({ storageId: "own", storage: bucket }),
}));

const recordings = new Map<string, StoredRecording>();
vi.mock("@/server/store", () => ({
  store: {
    findRecording: async (id: string) => recordings.get(id) ?? null,
    insertRecording: async (recording: StoredRecording) => {
      recordings.set(recording.id, recording);
    },
    insertComment: async () => undefined,
    listComments: async () => [],
    readDoc: async (name: string) =>
      name === "teams/team567890"
        ? { id: "team567890", members: [{ userId: "owner" }, { userId: "teammate" }], invites: [] }
        : null,
    changeDoc: async () => null,
  },
}));

let visitor: string | null = null;
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUserList: async () => ({ data: [] }) } }),
}));
vi.mock("@/server/owner", () => ({
  getOwnerId: async () => visitor,
  requireOwnerId: async () => visitor,
  siteOrigin: async () => "https://blimp.test",
}));

const {
  addComment,
  createRecording,
  freshVideo,
  getPlaybackUrl,
  getRecording,
  isLocked,
  mayJoinIn,
  openMedia,
  updateRecording,
} = await import("@/server/recordings");

const VIDEO = "abcdefghijkl";
const nothingSeen = { comments: 0, reactions: 0, people: "" };
const comment = createCommentSchema.parse({ author: "Ana", body: "Hi", atMs: 0 });

beforeEach(() => {
  recordings.clear();
  recordings.set(VIDEO, {
    id: VIDEO,
    ownerId: "owner",
    teamId: "team567890",
    kind: "video",
    title: "Secret",
    status: "ready",
    durationMs: 1000,
    cameraOffsetMs: 0,
    tracks: { screen: { mimeType: "video/mp4", uploadId: "a" } },
    edit: DEFAULT_EDIT,
    posterVersion: "one",
    isPrivate: true,
    createdAt: new Date().toISOString(),
  });
});

describe("a private video", () => {
  it.each([null, "stranger"])("has every way in closed to %s", async (who) => {
    visitor = who;
    expect(await getRecording(VIDEO)).toBeNull();
    expect(await isLocked(VIDEO)).toBe(true);
    await expect(getPlaybackUrl(VIDEO, "screen")).rejects.toThrow(/private/);
    await expect(openMedia(VIDEO, "screen", null)).rejects.toThrow(/private/);
    await expect(openMedia(VIDEO, "poster", null)).rejects.toThrow(/private/);
    await expect(freshVideo(VIDEO, nothingSeen)).rejects.toThrow(/private/);
    await expect(addComment(VIDEO, comment)).rejects.toThrow();
    expect(await mayJoinIn(recordings.get(VIDEO)!, "reactions")).toBe(false);
  });

  it.each(["owner", "teammate"])("opens for its %s", async (who) => {
    visitor = who;
    expect((await getRecording(VIDEO))?.recording.title).toBe("Secret");
    expect((await freshVideo(VIDEO, { ...nothingSeen, people: "" })).canEdit).toBe(true);
    expect(await getPlaybackUrl(VIDEO, "screen")).toContain(VIDEO);
    expect(await mayJoinIn(recordings.get(VIDEO)!, "comments")).toBe(true);
  });

  it("can only be opened up by its owner", async () => {
    visitor = "teammate";
    await expect(updateRecording(VIDEO, { isPrivate: false })).rejects.toThrow(/Only the person/);
  });

  it("opens for anyone once it's public", async () => {
    visitor = null;
    recordings.get(VIDEO)!.isPrivate = false;
    expect(await getPlaybackUrl(VIDEO, "screen")).toContain(VIDEO);
    expect(await isLocked(VIDEO)).toBe(false);
  });
});

describe("a new take", () => {
  it("is private, with its effects, from the moment its link exists", async () => {
    visitor = "owner";
    const effects = { ...NO_EFFECTS, room: { type: "blur" as const, amount: 0.75 } };
    const made = await createRecording({
      tracks: { camera: "video/mp4" },
      backdrop: "pool",
      isPrivate: true,
      effects,
    });
    const saved = recordings.get(made.id)!;
    expect(saved.isPrivate).toBe(true);
    expect(saved.edit.camera.effects).toEqual(effects);
  });
});

describe("versions", () => {
  it("compares numbers, not letters", () => {
    expect(isNewer("0.1.10", "0.1.9")).toBe(true);
    expect(isNewer("v0.2.0", "0.1.9")).toBe(true);
    expect(isNewer("0.1.9", "0.1.9")).toBe(false);
    expect(isNewer("0.1.8", "0.1.9")).toBe(false);
  });

  it("keeps a report short enough for a link", () => {
    const url = issueUrl("x".repeat(50_000));
    expect(url.length).toBeLessThan(8000);
  });
});

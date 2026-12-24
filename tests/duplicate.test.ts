import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_EDIT } from "@/lib/edit";
import type { StoredRecording } from "@/server/store";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

/** The owner's own bucket, as file name to bytes. */
const files = new Map<string, string>();
const bucket = {
  async open(key: string) {
    const file = files.get(key);
    return file === undefined
      ? null
      : new Response(file, { headers: { "content-type": "image/png" } });
  },
  async saveImage(key: string, image: ArrayBuffer) {
    files.set(key, new TextDecoder().decode(image));
  },
  async remove(key: string) {
    files.delete(key);
  },
  playbackUrl: async (key: string) => `https://bucket.test/${key}`,
};
vi.mock("@/server/accounts", () => ({
  storageFor: async () => bucket,
  activeStorage: async () => null,
  storageForNew: async () => bucket,
}));

const recordings = new Map<string, StoredRecording>();
const docs = new Map<string, unknown>();
vi.mock("@/server/store", () => ({
  store: {
    findRecording: async (id: string) => recordings.get(id) ?? null,
    listRecordings: async (ownerId: string) =>
      [...recordings.values()].filter((recording) => recording.ownerId === ownerId),
    async insertRecording(recording: StoredRecording) {
      recordings.set(recording.id, recording);
    },
    async deleteRecording({ id }: StoredRecording) {
      recordings.delete(id);
    },
    readDoc: async (key: string) => docs.get(key) ?? null,
    async changeDoc(key: string, change: (current: unknown) => unknown) {
      docs.set(key, change(docs.get(key) ?? null));
    },
  },
}));

vi.mock("@/server/owner", () => ({
  getOwnerId: async () => "me",
  requireOwnerId: async () => "me",
  claimLegacyRecordings: async () => undefined,
  siteOrigin: async () => "https://blimp.test",
}));
vi.mock("@/server/teams", () => ({
  canEdit: async () => false,
  ownerOf: async () => null,
  teamNameOf: async () => null,
}));

const { deleteRecording, duplicateRecording, getPlaybackUrl, openMedia } =
  await import("@/server/recordings");

const ORIGINAL = "original-001";

beforeEach(() => {
  files.clear();
  recordings.clear();
  docs.clear();
  files.set(`${ORIGINAL}/screen`, "screen video");
  files.set(`${ORIGINAL}/camera`, "camera video");
  files.set(`${ORIGINAL}/poster`, "poster picture");
  recordings.set(ORIGINAL, {
    id: ORIGINAL,
    ownerId: "me",
    storageId: "own",
    kind: "video",
    title: "Demo",
    status: "ready",
    durationMs: 10_000,
    cameraOffsetMs: 0,
    tracks: {
      screen: { mimeType: "video/webm", uploadId: "a" },
      camera: { mimeType: "video/webm", uploadId: "b" },
    },
    edit: DEFAULT_EDIT,
    createdAt: new Date().toISOString(),
  });
});

describe("duplicating a video", () => {
  it("plays the original's video files and has its own pictures", async () => {
    const copy = await duplicateRecording(ORIGINAL);
    expect(copy.id).not.toBe(ORIGINAL);
    expect(copy.title).toBe("Demo (copy)");
    // Only the small picture was copied; the videos are shared.
    expect(files.get(`${copy.id}/poster`)).toBe("poster picture");
    expect(files.has(`${copy.id}/screen`)).toBe(false);
    const screen = await openMedia(copy.id, "screen", null);
    expect(await screen.text()).toBe("screen video");
  });

  it("keeps the shared files until neither video needs them", async () => {
    const copy = await duplicateRecording(ORIGINAL);
    await deleteRecording(ORIGINAL);
    expect(files.has(`${ORIGINAL}/screen`)).toBe(true);
    expect(files.has(`${ORIGINAL}/poster`)).toBe(false);
    expect(await (await openMedia(copy.id, "camera", null)).text()).toBe("camera video");

    await deleteRecording(copy.id);
    expect([...files.keys()]).toEqual([]);
  });

  it("copies of a copy share the same files", async () => {
    const first = await duplicateRecording(ORIGINAL);
    const second = await duplicateRecording(first.id);
    await deleteRecording(first.id);
    await deleteRecording(ORIGINAL);
    expect(await (await openMedia(second.id, "screen", null)).text()).toBe("screen video");
    expect(await getPlaybackUrl(second.id, "screen")).toBe(
      `https://bucket.test/${ORIGINAL}/screen`,
    );
  });

  it("refuses free videos, which can't be kept", async () => {
    recordings.set(ORIGINAL, {
      ...recordings.get(ORIGINAL)!,
      expiresAt: new Date(Date.now() + 1000).toISOString(),
    });
    await expect(duplicateRecording(ORIGINAL)).rejects.toThrow(/Free videos/);
  });
});

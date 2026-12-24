import { beforeEach, describe, expect, it, vi } from "vitest";
import { PART_SIZE, type UploadedPart } from "@/lib/recording";
import type { VideoStorage } from "@/server/storage/types";
import type { StoredRecording } from "@/server/store";

vi.mock("server-only", () => ({}));

/** Blimp's own space, holding one free video of two and a half parts. */
const blimpFiles = new Map<string, Uint8Array>();
vi.mock("@/server/storage", () => ({
  storage: {
    async open(key: string) {
      const file = blimpFiles.get(key);
      if (!file) return null;
      // Arrives in uneven pieces, as a real download does.
      const pieces = [file.subarray(0, 1_000_003), file.subarray(1_000_003)];
      const body = new ReadableStream({
        start(controller) {
          for (const piece of pieces) controller.enqueue(piece);
          controller.close();
        },
      });
      return new Response(body, {
        headers: { "content-length": String(file.byteLength), "content-type": "video/webm" },
      });
    },
    async remove(key: string) {
      blimpFiles.delete(key);
    },
    hasRoom: async () => true,
  },
}));

const docs = new Map<string, unknown>();
const recordings = new Map<string, StoredRecording>();
vi.mock("@/server/store", () => ({
  store: {
    listRecordings: async (ownerId: string) =>
      [...recordings.values()].filter((recording) => recording.ownerId === ownerId),
    async changeRecording(id: string, change: (current: StoredRecording) => StoredRecording) {
      recordings.set(id, change(recordings.get(id)!));
    },
    readDoc: async (key: string) => docs.get(key) ?? null,
    async changeDoc(key: string, change: (current: unknown) => unknown) {
      docs.set(key, change(docs.get(key) ?? null));
    },
  },
}));

/** The bucket the person has just connected. Parts arrive by signed address; pictures whole. */
const received: { key: string; parts: Map<number, Uint8Array> }[] = [];
const ownPictures = new Map<string, Uint8Array>();
const ownStorage = {
  async startUpload(key: string) {
    received.push({ key, parts: new Map() });
    return `upload-${received.length}`;
  },
  signPart: async (key: string, uploadId: string, partNumber: number) => ({
    kind: "url" as const,
    url: `https://bucket.test/${key}?upload=${uploadId}&part=${partNumber}`,
  }),
  finishUpload: async (_key: string, _id: string, parts: UploadedPart[]) => parts.length > 0,
  async saveImage(key: string, image: ArrayBuffer) {
    ownPictures.set(key, new Uint8Array(image));
  },
  async open(key: string) {
    const picture = ownPictures.get(key);
    return picture ? new Response(picture as BodyInit) : null;
  },
} as unknown as VideoStorage;

vi.mock("@/server/accounts", () => ({
  activeStorage: async () => ({ storageId: "own", storage: ownStorage }),
}));

vi.stubGlobal(
  "fetch",
  vi.fn(async (url: string, init: RequestInit) => {
    const part = Number(new URL(url).searchParams.get("part"));
    received.at(-1)!.parts.set(part, new Uint8Array(init.body as Uint8Array));
    return new Response(null, { headers: { etag: `"etag-${part}"` } });
  }),
);

const { moveTrialsHome } = await import("@/server/trials");

describe("moving free videos home", () => {
  beforeEach(() => {
    blimpFiles.clear();
    docs.clear();
    recordings.clear();
    received.length = 0;
    ownPictures.clear();
  });

  it("copies each track in equal parts, then points the video at the person's storage", async () => {
    // Marked every so often, so a part copied out of place or twice would show.
    const video = new Uint8Array(PART_SIZE * 2 + 12_345);
    for (let at = 0; at < video.byteLength; at += 997) video[at] = (at / 997) % 251;
    blimpFiles.set("free1/camera", video);
    recordings.set("free1", {
      id: "free1",
      ownerId: "me",
      status: "ready",
      tracks: { camera: { mimeType: "video/webm;codecs=vp9", uploadId: "old" } },
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    } as StoredRecording);

    expect(await moveTrialsHome("me", "https://blimp.test")).toEqual({ moved: 1, failed: 0 });

    const [upload] = received;
    expect(upload.key).toBe("free1/camera");
    expect([...upload.parts.values()].map((part) => part.byteLength)).toEqual([
      PART_SIZE,
      PART_SIZE,
      12_345,
    ]);
    const joined = new Uint8Array(video.byteLength);
    let at = 0;
    for (const part of upload.parts.values()) {
      joined.set(part, at);
      at += part.byteLength;
    }
    expect(joined).toEqual(video);

    const moved = recordings.get("free1")!;
    expect(moved.storageId).toBe("own");
    expect(moved.expiresAt).toBeUndefined();
    expect(moved.tracks.camera?.uploadId).toBe("upload-1");
    expect(blimpFiles.size).toBe(0);
  }, 20_000);

  it("moves a free screenshot as a picture, not in parts", async () => {
    const picture = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    blimpFiles.set("shot1/screen", picture);
    recordings.set("shot1", {
      id: "shot1",
      ownerId: "me",
      kind: "screenshot",
      status: "ready",
      tracks: { screen: { mimeType: "image/png", uploadId: "" } },
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    } as StoredRecording);

    expect(await moveTrialsHome("me", "https://blimp.test")).toEqual({ moved: 1, failed: 0 });

    expect(received).toEqual([]);
    expect(ownPictures.get("shot1/screen")).toEqual(picture);
    const moved = recordings.get("shot1")!;
    expect(moved.storageId).toBe("own");
    expect(moved.expiresAt).toBeUndefined();
    expect(moved.tracks.screen).toEqual({ mimeType: "image/png", uploadId: "" });
    expect(blimpFiles.size).toBe(0);
  });

  it("leaves a video it couldn't copy as a free video, to try again later", async () => {
    recordings.set("free2", {
      id: "free2",
      ownerId: "me",
      status: "ready",
      tracks: { camera: { mimeType: "video/webm", uploadId: "old" } },
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    } as StoredRecording);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(await moveTrialsHome("me", "https://blimp.test")).toEqual({ moved: 0, failed: 1 });
    expect(recordings.get("free2")!.expiresAt).toBeDefined();
  });
});

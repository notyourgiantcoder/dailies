import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { PART_SIZE } from "@/lib/recording";
import { INDEX_SPACE, withIndex, withSpace } from "@/recorder/mp4-index";
import { TrackUploader } from "@/recorder/track-uploader";

const u32 = (value: number) => {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
};
const join = (parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));
const box = (type: string, ...parts: Uint8Array[]) => {
  const body = join(parts);
  return join([u32(body.length + 8), new TextEncoder().encode(type), body]);
};
const zeros = (count: number) => new Uint8Array(count);

const TIMESCALE = 1000;
/** A recording shaped like Chrome's: a description, then one fragment a second. */
function recordingOf(fragmentSizes: number[], track = 1) {
  const tkhd = box("tkhd", u32(0), zeros(8), u32(track), zeros(60));
  const mdhd = box("mdhd", u32(0), zeros(8), u32(TIMESCALE), zeros(8));
  const start = [
    box("ftyp", zeros(16)),
    box("moov", box("mvhd", zeros(100)), box("trak", tkhd, box("mdia", mdhd))),
  ];
  const fragments = fragmentSizes.map((size, index) =>
    join([
      box(
        "moof",
        box("mfhd", zeros(8)),
        box("traf", box("tfhd", u32(0), u32(track)), box("tfdt", u32(0), u32(index * TIMESCALE))),
      ),
      box("mdat", new Uint8Array(size).fill(index + 1)),
    ]),
  );
  return { start: join(start), fragments };
}
const blobOf = (...parts: Uint8Array[]) =>
  new Blob(parts as Uint8Array<ArrayBuffer>[], { type: "video/mp4;codecs=avc1" });
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** Follows the index the way a player does, and says where each entry lands. */
function readIndex(file: Uint8Array, at: number) {
  const view = new DataView(file.buffer, file.byteOffset);
  const typeAt = (place: number) => new TextDecoder().decode(file.subarray(place + 4, place + 8));
  expect(typeAt(at)).toBe("free");
  const sidx = at + view.getUint32(at);
  if (typeAt(sidx) !== "sidx") return null;
  const count = view.getUint16(sidx + 38);
  let place = sidx + view.getUint32(sidx);
  const entries = Array.from({ length: count }, (_, index) => {
    const entry = sidx + 40 + index * 12;
    const found = { type: typeAt(place), ms: view.getUint32(entry + 4) };
    place += view.getUint32(entry);
    return found;
  });
  return { entries, end: place };
}

describe("the index in a recorded MP4", () => {
  it("points at every fragment and ends exactly where the file does", async () => {
    const { start, fragments } = recordingOf([500, 40, 9000]);
    const file = blobOf(start, ...fragments);
    const indexed = await bytesOf((await withIndex(file, file, 2600))!);
    expect(indexed.length).toBe(file.size + INDEX_SPACE);
    expect(readIndex(indexed, start.length)).toEqual({
      entries: [
        { type: "moof", ms: 1000 },
        { type: "moof", ms: 1000 },
        { type: "moof", ms: 600 },
      ],
      end: indexed.length,
    });
  });

  it("leaves a file alone when it was cut off partway", async () => {
    const { start, fragments } = recordingOf([500, 500]);
    const file = blobOf(start, ...fragments).slice(0, -100);
    expect(await withIndex(file, file, 2000)).toBeNull();
  });

  it("leaves a file alone when it isn't an MP4", async () => {
    const file = new Blob(["not a video at all, just some words"]);
    expect(await withIndex(file, file, 1000)).toBeNull();
    expect((await withSpace(file)).size).toBe(file.size + INDEX_SPACE);
  });

  it("keeps to its space when a recording has too many fragments", async () => {
    const { start, fragments } = recordingOf(Array.from({ length: 1500 }, () => 1));
    const file = blobOf(start, ...fragments);
    expect(await withIndex(file, file, 1_500_000)).toBeNull();
  });
});

describe("uploading a recording", () => {
  let sent: { part: number; body: Uint8Array }[];
  let kind: "url" | "drive";
  beforeEach(() => {
    sent = [];
    kind = "url";
    vi.spyOn(api, "signPart").mockImplementation(async (_id, _track, part) => ({
      kind,
      url: `https://storage.test/${part}`,
    }));
    vi.stubGlobal("fetch", async (url: string, init: { body: Blob }) => {
      sent.push({ part: Number(url.split("/").at(-1)), body: await bytesOf(init.body) });
      return new Response("{}", { headers: { etag: `tag-${sent.length}` } });
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const upload = async (chunks: Blob[], durationMs: number) => {
    const uploader = new TrackUploader("take", "screen");
    for (const chunk of chunks) uploader.push(chunk);
    const receipts = await uploader.finish(durationMs);
    // What storage ends up with: the newest of each part, in order.
    const latest = new Map(sent.map(({ part, body }) => [part, body]));
    const parts = [...latest].sort(([a], [b]) => a - b).map(([, body]) => body);
    return { uploader, receipts, parts, stored: join(parts) };
  };

  it("sends the first part again with the index, without changing any part's size", async () => {
    const { start, fragments } = recordingOf([3e6, 3e6, 3e6, 3e6]);
    const { uploader, receipts, parts, stored } = await upload(
      [blobOf(start, fragments[0]), ...fragments.slice(1).map((each) => blobOf(each))],
      4000,
    );
    expect(sent.map(({ part }) => part)).toEqual([1, 2, 3, 1]);
    expect(parts.slice(0, -1).map(({ length }) => length)).toEqual([PART_SIZE, PART_SIZE]);
    expect(receipts.find(({ partNumber }) => partNumber === 1)?.etag).toBe("tag-4");
    expect(readIndex(stored, start.length)?.end).toBe(stored.length);
    const original = await bytesOf(uploader.file);
    const kept = join([
      stored.subarray(0, start.length),
      stored.subarray(start.length + INDEX_SPACE),
    ]);
    expect(Buffer.compare(kept, original)).toBe(0);
  });

  it("indexes a short recording before sending its only part", async () => {
    const { start, fragments } = recordingOf([900, 900]);
    const { stored } = await upload([blobOf(start, ...fragments)], 2000);
    expect(sent.map(({ part }) => part)).toEqual([1]);
    expect(readIndex(stored, start.length)?.entries).toHaveLength(2);
  });

  it("never goes back on Drive, which only takes parts in order", async () => {
    kind = "drive";
    const { start, fragments } = recordingOf([4e6, 4e6]);
    vi.stubGlobal("fetch", async (url: string, init: { body: Blob }) => {
      const part = Number(url.split("/").at(-1));
      sent.push({ part, body: await bytesOf(init.body) });
      return part === 1 ? { status: 308, ok: false } : new Response('{"id":"file"}');
    });
    const { stored } = await upload([blobOf(start, ...fragments)], 2000);
    expect(sent.map(({ part }) => part)).toEqual([1, 2]);
    expect(readIndex(stored, start.length)).toBeNull();
  });

  it("sends other kinds of video exactly as they were recorded", async () => {
    const words = new Blob(["webm"], { type: "video/webm" });
    const { stored } = await upload([words, words], 1000);
    expect(new TextDecoder().decode(stored)).toBe("webmwebm");
  });
});

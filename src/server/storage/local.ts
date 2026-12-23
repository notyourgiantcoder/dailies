import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { TRACK_KINDS, IMAGE_KINDS } from "@/lib/recording";
import { localDataDir } from "../config";
import type { VideoStorage } from "./types";

const mediaDir = path.join(localDataDir, "media");
const partsDir = (key: string) => path.join(mediaDir, `${key}.parts`);
const videoFile = (key: string) => path.join(mediaDir, key);

/** Keys look like "<recording id>/<kind>"; anything else could escape the folder. */
const SAFE_KEY = new RegExp(`^[\\w-]+/(${[...TRACK_KINDS, ...IMAGE_KINDS].join("|")})$`);
export const isSafeKey = (key: string) => SAFE_KEY.test(key);

export const localStorage: VideoStorage = {
  hasRoom: async () => true,

  async startUpload(key) {
    await fs.mkdir(partsDir(key), { recursive: true });
    return "local";
  },

  signPart: async (key, _uploadId, partNumber) => ({
    kind: "url",
    url: `/api/dev-storage/${key}?part=${partNumber}`,
  }),

  async finishUpload(key) {
    const names = await fs.readdir(partsDir(key)).catch(() => []);
    if (names.length === 0) return false;
    const inOrder = names.sort((a, b) => Number(a) - Number(b));
    for (const [index, name] of inOrder.entries()) {
      await pipeline(
        createReadStream(path.join(partsDir(key), name)),
        createWriteStream(videoFile(key), { flags: index === 0 ? "w" : "a" }),
      );
    }
    await fs.rm(partsDir(key), { recursive: true });
    return true;
  },

  playbackUrl: async (key) => `/api/dev-storage/${key}`,

  async saveImage(key, image) {
    await fs.mkdir(path.dirname(videoFile(key)), { recursive: true });
    await fs.writeFile(videoFile(key), Buffer.from(image));
  },

  open: (key, range) => readVideo(key, range).catch(() => null),

  async remove(key) {
    await fs.rm(path.dirname(videoFile(key)), { recursive: true, force: true });
  },
};

export async function writePart(key: string, partNumber: number, body: ReadableStream) {
  await pipeline(
    Readable.fromWeb(body as NodeReadableStream),
    createWriteStream(path.join(partsDir(key), String(partNumber))),
  );
}

/** Serves byte ranges, which browsers need before they allow seeking. */
export async function readVideo(key: string, rangeHeader: string | null) {
  const { size } = await fs.stat(videoFile(key));
  const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader ?? "");
  const start = match ? Number(match[1]) : 0;
  const end = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416 });

  const stream = createReadStream(videoFile(key), { start, end });
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: match ? 206 : 200,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
      ...(match && { "Content-Range": `bytes ${start}-${end}/${size}` }),
    },
  });
}

import { api, ApiError } from "@/lib/api";
import {
  PART_SIZE,
  type TrackKind,
  type UploadedPart,
  type UploadedParts,
  type UploadTarget,
} from "@/lib/recording";
import { keepVideo } from "@/lib/video-file";
import { INDEX_SPACE, withIndex, withSpace } from "./mp4-index";
import { PartBuffer } from "./part-buffer";

const MAX_ATTEMPTS = 5;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Place = { start: number; isLast: boolean; total: number };

/**
 * Drive takes the whole file as one stream of bytes. Each part says where it sits, and the
 * last says how long the file is, which closes the upload. Drive answers 308 until then.
 */
async function sendToDrive(url: string, part: Blob, { start, isLast, total }: Place) {
  const range =
    part.size === 0
      ? `bytes */${total}`
      : `bytes ${start}-${start + part.size - 1}/${isLast ? total : "*"}`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Range": range },
    body: part,
    redirect: "manual",
  });
  if (!isLast && response.status === 308) return "";
  if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
  const file = (await response.json().catch(() => null)) as { id?: string } | null;
  return file?.id ?? "";
}

/** Sends one part to wherever the server pointed, and returns its receipt. */
async function sendPart(target: UploadTarget, part: Blob, partNumber: number, place: Place) {
  if (target.kind === "drive") return sendToDrive(target.url, part, place);
  if (target.kind === "vercel-blob") {
    const { uploadPart } = await import("@vercel/blob/client");
    const { pathname, key, uploadId, token } = target;
    const options = { access: "private", token, key, uploadId, partNumber } as const;
    return (await uploadPart(pathname, part, options)).etag;
  }
  const response = await fetch(target.url, { method: "PUT", body: part });
  if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
  return response.headers.get("etag") ?? "";
}

/**
 * Uploads one track in order while it is still being recorded. An MP4 leaves room for an index in
 * its first part, which is sent again at the end with the index filled in.
 */
export class TrackUploader {
  private buffer = new PartBuffer(PART_SIZE);
  private readonly chunks: Blob[] = [];
  private readonly uploaded = new Map<number, UploadedPart>();
  /** The first part as recorded, kept until the index can be added. */
  private head: Blob | null = null;
  private hasIndex = false;
  private nextPartNumber = 1;
  private totalBytes = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly recordingId: string,
    readonly track: TrackKind,
  ) {}

  /** Everything recorded so far, as one file. */
  get file() {
    return new Blob(this.chunks, { type: this.chunks[0]?.type.split(";")[0] });
  }

  push(chunk: Blob) {
    if (this.chunks.length === 0 && chunk.type.startsWith("video/mp4")) {
      this.hasIndex = true;
      this.buffer = new PartBuffer(PART_SIZE, PART_SIZE - INDEX_SPACE);
    }
    this.chunks.push(chunk);
    for (const part of this.buffer.push(chunk)) {
      if (this.hasIndex && !this.head) {
        this.head = part;
        this.enqueue(part.size + INDEX_SPACE, () => withSpace(part));
      } else this.enqueue(part.size, () => part);
    }
  }

  /** Sends the last part and waits for everything. Rejects if any part failed. */
  async finish(durationMs: number): Promise<UploadedPart[]> {
    // Always a last part, even an empty one, because Drive needs telling the file is done.
    const last = this.buffer.flush() ?? new Blob([]);
    const { head, file } = this;
    if (this.hasIndex && !head && last.size > 0) {
      const whole = async () => (await withIndex(last, file, durationMs)) ?? withSpace(last);
      this.enqueue(last.size + INDEX_SPACE, whole, true);
    } else this.enqueue(last.size, () => last, true);
    await this.queue;
    if (head) await this.fillIndex(head, file, durationMs);
    return [...this.uploaded.values()];
  }

  /** Replaces the first part. Drive can't go back, so its videos open the slower way. */
  private async fillIndex(head: Blob, file: Blob, durationMs: number) {
    const part = await withIndex(head, file, durationMs);
    if (!part) return;
    const place = { start: 0, isLast: false, total: part.size };
    await this.uploadWithRetries(part, 1, place, ({ kind }) => kind !== "drive");
  }

  private enqueue(size: number, getPart: () => Blob | Promise<Blob>, isLast = false) {
    const partNumber = this.nextPartNumber++;
    const place = { start: this.totalBytes, isLast, total: this.totalBytes + size };
    this.totalBytes += size;
    this.queue = this.queue.then(async () =>
      this.uploadWithRetries(await getPart(), partNumber, place),
    );
    // finish() reports the failure; this stops the browser logging it twice.
    this.queue.catch(() => undefined);
  }

  private async uploadWithRetries(
    part: Blob,
    partNumber: number,
    place: Place,
    // Elsewhere an empty last part means nothing is left to send.
    isWanted = ({ kind }: UploadTarget) => part.size > 0 || kind === "drive",
  ) {
    for (let attempt = 1; ; attempt++) {
      try {
        const target = await api.signPart(this.recordingId, this.track, partNumber);
        if (!isWanted(target)) return;
        const etag = await sendPart(target, part, partNumber, place);
        this.uploaded.set(partNumber, { partNumber, etag });
        return;
      } catch (error) {
        const isRejected = error instanceof ApiError && error.status < 500;
        if (isRejected || attempt === MAX_ATTEMPTS) throw error;
        await wait(500 * 2 ** attempt);
      }
    }
  }
}

export async function finishUploads(
  uploaders: TrackUploader[],
  durationMs: number,
): Promise<UploadedParts> {
  const finished = await Promise.all(
    uploaders.map(async (uploader) => [uploader.track, await uploader.finish(durationMs)] as const),
  );
  return Object.fromEntries(finished);
}

/** Leaves the finished videos on this device, so the editor opens them without a download. */
export const keepFiles = (recordingId: string, uploaders: TrackUploader[]) =>
  Promise.all(uploaders.map(({ track, file }) => keepVideo(recordingId, track, file)));

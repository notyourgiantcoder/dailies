import { api, ApiError } from "@/lib/api";
import {
  PART_SIZE,
  type TrackKind,
  type UploadedPart,
  type UploadedParts,
  type UploadTarget,
} from "@/lib/recording";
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

/** Uploads one track in order while it is still being recorded. */
export class TrackUploader {
  private readonly buffer = new PartBuffer(PART_SIZE);
  private readonly uploaded: UploadedPart[] = [];
  private nextPartNumber = 1;
  private totalBytes = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly recordingId: string,
    readonly track: TrackKind,
  ) {}

  push(chunk: Blob) {
    for (const part of this.buffer.push(chunk)) this.enqueue(part);
  }

  /** Sends the last part and waits for everything. Rejects if any part failed. */
  async finish(): Promise<UploadedPart[]> {
    // Always a last part, even an empty one, because Drive needs telling the file is done.
    this.enqueue(this.buffer.flush() ?? new Blob([]), true);
    await this.queue;
    return this.uploaded;
  }

  private enqueue(part: Blob, isLast = false) {
    const partNumber = this.nextPartNumber++;
    const place = { start: this.totalBytes, isLast, total: this.totalBytes + part.size };
    this.totalBytes += part.size;
    this.queue = this.queue.then(() => this.uploadWithRetries(part, partNumber, place));
    // finish() reports the failure; this stops the browser logging it twice.
    this.queue.catch(() => undefined);
  }

  private async uploadWithRetries(part: Blob, partNumber: number, place: Place) {
    for (let attempt = 1; ; attempt++) {
      try {
        const target = await api.signPart(this.recordingId, this.track, partNumber);
        // Elsewhere an empty last part means nothing is left to send.
        if (part.size === 0 && target.kind !== "drive") return;
        const etag = await sendPart(target, part, partNumber, place);
        this.uploaded.push({ partNumber, etag });
        return;
      } catch (error) {
        const isRejected = error instanceof ApiError && error.status < 500;
        if (isRejected || attempt === MAX_ATTEMPTS) throw error;
        await wait(500 * 2 ** attempt);
      }
    }
  }
}

export async function finishUploads(uploaders: TrackUploader[]): Promise<UploadedParts> {
  const finished = await Promise.all(
    uploaders.map(async (uploader) => [uploader.track, await uploader.finish()] as const),
  );
  return Object.fromEntries(finished);
}

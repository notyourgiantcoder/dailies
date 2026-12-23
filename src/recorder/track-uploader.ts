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

/** Sends one part to wherever the server pointed, and returns its receipt. */
async function sendPart(target: UploadTarget, part: Blob, partNumber: number) {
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
    const last = this.buffer.flush();
    if (last) this.enqueue(last);
    await this.queue;
    return this.uploaded;
  }

  private enqueue(part: Blob) {
    const partNumber = this.nextPartNumber++;
    this.queue = this.queue.then(() => this.uploadWithRetries(part, partNumber));
    // finish() reports the failure; this stops the browser logging it twice.
    this.queue.catch(() => undefined);
  }

  private async uploadWithRetries(part: Blob, partNumber: number) {
    for (let attempt = 1; ; attempt++) {
      try {
        const target = await api.signPart(this.recordingId, this.track, partNumber);
        const etag = await sendPart(target, part, partNumber);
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

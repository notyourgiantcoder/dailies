import { api, ApiError } from "@/lib/api";
import { PART_SIZE, type TrackKind } from "@/lib/recording";
import { PartBuffer } from "./part-buffer";

const MAX_ATTEMPTS = 5;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Uploads one track in order while it is still being recorded. */
export class TrackUploader {
  private readonly buffer = new PartBuffer(PART_SIZE);
  private nextPartNumber = 1;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly recordingId: string,
    private readonly track: TrackKind,
  ) {}

  push(chunk: Blob) {
    for (const part of this.buffer.push(chunk)) this.enqueue(part);
  }

  /** Sends the last part and waits for everything. Rejects if any part failed. */
  finish(): Promise<void> {
    const last = this.buffer.flush();
    if (last) this.enqueue(last);
    return this.queue;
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
        const url = await api.signPart(this.recordingId, this.track, partNumber);
        const response = await fetch(url, { method: "PUT", body: part });
        if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
        return;
      } catch (error) {
        const isRejected = error instanceof ApiError && error.status < 500;
        if (isRejected || attempt === MAX_ATTEMPTS) throw error;
        await wait(500 * 2 ** attempt);
      }
    }
  }
}

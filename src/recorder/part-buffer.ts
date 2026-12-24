/**
 * Recorders emit chunks of any size, but storage wants parts of one exact size.
 * This cuts the first into the second. The same chunks always give the same
 * parts, so a crashed upload can be replayed over the top of itself.
 */
export class PartBuffer {
  private pending: Blob[] = [];
  private pendingSize = 0;

  private isFirst = true;

  constructor(
    private readonly partSize: number,
    /** Smaller when something is added to the first part later. */
    private readonly firstPartSize = partSize,
  ) {}

  /** Adds a chunk and returns any parts that are now full. */
  push(chunk: Blob): Blob[] {
    this.pending.push(chunk);
    this.pendingSize += chunk.size;
    if (this.pendingSize < this.nextSize) return [];

    const joined = new Blob(this.pending);
    const parts: Blob[] = [];
    let offset = 0;
    while (joined.size - offset >= this.nextSize) {
      parts.push(joined.slice(offset, offset + this.nextSize));
      offset += this.nextSize;
      this.isFirst = false;
    }
    const rest = joined.slice(offset);
    this.pending = rest.size > 0 ? [rest] : [];
    this.pendingSize = rest.size;
    return parts;
  }

  private get nextSize() {
    return this.isFirst ? this.firstPartSize : this.partSize;
  }

  /** Returns whatever is left as the final, shorter part. */
  flush(): Blob | null {
    if (this.pendingSize === 0) return null;
    const last = new Blob(this.pending);
    this.pending = [];
    this.pendingSize = 0;
    return last;
  }
}

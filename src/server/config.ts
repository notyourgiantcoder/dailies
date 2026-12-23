import "server-only";
import path from "node:path";

/** Added by Vercel when a Blob store is connected. Without it, everything goes to disk. */
export const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() || undefined;

export const localDataDir = path.join(process.cwd(), ".data");

/** Vercel's disk is wiped between requests, so a recording there needs Blob to be kept. */
export const canSaveRecordings = Boolean(blobToken) || !process.env.VERCEL;

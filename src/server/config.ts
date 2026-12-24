import "server-only";
import path from "node:path";

/** Added by Vercel when a Blob store is connected. Without it, everything goes to disk. */
export const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() || undefined;

/**
 * Upstash Redis, added through the Vercel Marketplace, keeps Blimp's own records: recordings,
 * comments, accounts and teams. It comes before Blob, whose free reads ran out in a day.
 */
const redisUrl = (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL)?.trim();
const redisToken = (process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN)?.trim();
export const redisConfig =
  redisUrl && redisToken ? { url: redisUrl, token: redisToken } : undefined;

export const localDataDir = path.join(process.cwd(), ".data");

/** Vercel's disk is wiped between requests, so records there need Redis or Blob to be kept. */
export const canSaveRecordings = Boolean(redisConfig || blobToken) || !process.env.VERCEL;

/**
 * Free videos, recorded before any storage is connected, are kept in Blimp's own Blob space (or
 * on disk while developing). BLIMP_FREE_VIDEOS=off pauses them, while that space is unavailable,
 * and then recording asks for storage first.
 */
export const freeVideosOn =
  (Boolean(blobToken) || !process.env.VERCEL) && process.env.BLIMP_FREE_VIDEOS?.trim() !== "off";

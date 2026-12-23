import "server-only";
import {
  completeMultipartUpload,
  createMultipartUpload,
  del,
  get,
  head,
  type IssuedSignedToken,
  issueSignedToken,
  list,
  presignUrl,
  put,
} from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { MAX_PARTS, PART_SIZE } from "@/lib/recording";
import type { VideoStorage } from "./types";

const access = "private";
const FOLDER = "videos/";
const HOUR_MS = 60 * 60 * 1000;

/**
 * The free plan holds 1 GB and locks the store for 30 days if that is passed.
 * Stopping here leaves room for the longest recording to finish.
 */
const FULL_AT_BYTES = 650 * 1024 * 1024;

/** Blob needs both of these for every part, so they travel together as our upload id. */
type Upload = { key: string; uploadId: string };
const readUpload = (id: string) => JSON.parse(id) as Upload;

export function createBlobStorage(token: string): VideoStorage {
  let readToken: IssuedSignedToken | undefined;

  /** One token signs links to every video, so playback rarely waits on Blob. */
  async function getReadToken() {
    if (!readToken || readToken.validUntil < Date.now() + 7 * HOUR_MS) {
      readToken = await issueSignedToken({
        token,
        pathname: "*",
        operations: ["get"],
        validUntil: Date.now() + 24 * HOUR_MS,
      });
    }
    return readToken;
  }

  return {
    async hasRoom() {
      const { blobs, hasMore } = await list({ token, prefix: FOLDER, limit: 1000 });
      return !hasMore && blobs.reduce((total, blob) => total + blob.size, 0) < FULL_AT_BYTES;
    },

    async startUpload(key, contentType) {
      const { key: blobKey, uploadId } = await createMultipartUpload(FOLDER + key, {
        token,
        access,
        contentType,
      });
      return JSON.stringify({ key: blobKey, uploadId } satisfies Upload);
    },

    async signPart(key, id) {
      const pathname = FOLDER + key;
      return {
        kind: "vercel-blob",
        pathname,
        ...readUpload(id),
        // Only good for this one file, and only for an hour.
        token: await generateClientTokenFromReadWriteToken({
          token,
          pathname,
          maximumSizeInBytes: PART_SIZE * MAX_PARTS,
          validUntil: Date.now() + HOUR_MS,
        }),
      };
    },

    async finishUpload(key, id, parts) {
      if (parts.length === 0) return false;
      const pathname = FOLDER + key;
      try {
        await completeMultipartUpload(pathname, parts, { token, access, ...readUpload(id) });
      } catch (error) {
        // A retry after a lost response lands here with the video already in place.
        const isSaved = await head(pathname, { token }).then(
          () => true,
          () => false,
        );
        if (!isSaved) throw error;
      }
      return true;
    },

    async playbackUrl(key) {
      const { presignedUrl } = await presignUrl(await getReadToken(), {
        operation: "get",
        pathname: FOLDER + key,
        access,
        validUntil: Date.now() + 6 * HOUR_MS,
      });
      return presignedUrl;
    },

    async saveImage(key, image, contentType) {
      await put(FOLDER + key, image, { token, access, contentType, allowOverwrite: true });
    },

    async open(key, range) {
      const headers = range ? { Range: range } : undefined;
      const found = await get(FOLDER + key, { token, access, useCache: false, headers });
      if (!found?.stream) return null;
      const part = found.headers.get("content-range");
      return new Response(found.stream, {
        status: part ? 206 : 200,
        headers: {
          "Accept-Ranges": "bytes",
          "Content-Type": found.blob.contentType,
          "Content-Length": String(found.blob.size),
          ...(part && { "Content-Range": part }),
        },
      });
    },

    remove: (key) => del(FOLDER + key, { token }),
  };
}

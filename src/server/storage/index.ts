import "server-only";
import { blobToken, freeBucket } from "../config";
import { createBlobStorage } from "./blob";
import { localStorage } from "./local";
import { createS3Storage } from "./s3";
import type { VideoStorage } from "./types";

const freeS3 = freeBucket ? createS3Storage(freeBucket) : undefined;

/** Where free videos go, before someone connects their own storage. */
export const storage: VideoStorage = freeS3
  ? freeS3
  : blobToken
    ? createBlobStorage(blobToken)
    : localStorage;

const readyFor = new Map<string, Promise<void>>();

/**
 * Before the first free video from a site address: checks Blimp's own bucket works and lets that
 * address upload to it. Once per address while the server runs; a failure is tried again later.
 */
export function readyFreeStorage(siteOrigin: string) {
  if (!freeS3) return Promise.resolve();
  let ready = readyFor.get(siteOrigin);
  if (!ready) {
    ready = freeS3.check(siteOrigin).then(({ cors }) => {
      if (!cors) {
        console.warn(
          `Blimp's free-video bucket wouldn't take upload rules for ${siteOrigin}. ` +
            "If uploads fail, add them in the bucket's own settings.",
        );
      }
    });
    ready.catch(() => readyFor.delete(siteOrigin));
    readyFor.set(siteOrigin, ready);
  }
  return ready;
}

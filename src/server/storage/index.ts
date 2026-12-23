import "server-only";
import { assertLocalAllowed, r2Config } from "../config";
import { localStorage } from "./local";
import { createR2Storage } from "./r2";
import type { VideoStorage } from "./types";

let storage: VideoStorage | undefined;

export function getStorage(): VideoStorage {
  if (storage) return storage;
  if (r2Config) storage = createR2Storage(r2Config);
  else {
    assertLocalAllowed("Cloudflare R2");
    storage = localStorage;
  }
  return storage;
}

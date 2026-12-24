import "server-only";
import { blobToken, redisConfig } from "../config";
import { createBlobStore } from "./blob";
import { localStore } from "./local";
import { createRedisStore } from "./redis";
import type { Store } from "./types";

export type { Account, StorageConnection, StorageKind, StoredRecording } from "./types";

export const store: Store = redisConfig
  ? createRedisStore(redisConfig)
  : blobToken
    ? createBlobStore(blobToken)
    : localStore;

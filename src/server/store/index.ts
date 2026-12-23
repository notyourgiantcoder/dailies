import "server-only";
import { blobToken } from "../config";
import { createBlobStore } from "./blob";
import { localStore } from "./local";
import type { Store } from "./types";

export type { StoredRecording } from "./types";

export const store: Store = blobToken ? createBlobStore(blobToken) : localStore;

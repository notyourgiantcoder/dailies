import "server-only";
import { blobToken } from "../config";
import { createBlobStorage } from "./blob";
import { localStorage } from "./local";
import type { VideoStorage } from "./types";

export const storage: VideoStorage = blobToken ? createBlobStorage(blobToken) : localStorage;

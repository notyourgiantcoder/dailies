import "server-only";
import { BlobPreconditionFailedError, del, get, head, list, put } from "@vercel/blob";
import type { Comment } from "@/lib/recording";
import type { Account, Store, StoredRecording } from "./types";

/** One small JSON file per recording, with its comments inside. */
type Document = StoredRecording & { comments: Comment[] };

const MAX_ATTEMPTS = 5;
const documentPath = (id: string) => `data/recordings/${id}.json`;
/** An entry here is how a library finds its recordings without reading everyone's. */
const ownerFolder = (ownerId: string) => `data/owners/${ownerId}/`;
const accountPath = (userId: string) => `data/accounts/${userId}.json`;
const temporaryPath = (key: string) => `data/temporary/${key}.json`;

export function createBlobStore(token: string): Store {
  const options = { token, access: "private" } as const;

  async function read(id: string) {
    // The cached copy can be a minute old, which would undo someone's latest edit.
    const found = await get(documentPath(id), { ...options, useCache: false });
    if (!found?.stream) return null;
    return (await new Response(found.stream).json()) as Document;
  }

  /** Saves only if nobody else saved since we read, and otherwise tries again. */
  async function change(id: string, next: (current: Document) => Document) {
    for (let attempt = 1; ; attempt++) {
      // Read after the version, so a save in between makes ours fail rather than vanish.
      const { etag } = await head(documentPath(id), { token });
      const current = await read(id);
      if (!current) return;
      try {
        await put(documentPath(id), JSON.stringify(next(current)), {
          ...options,
          contentType: "application/json",
          allowOverwrite: true,
          ifMatch: etag,
        });
        return;
      } catch (error) {
        const wasBeaten = error instanceof BlobPreconditionFailedError;
        if (!wasBeaten || attempt === MAX_ATTEMPTS) throw error;
      }
    }
  }

  async function readJson<T>(pathname: string) {
    const found = await get(pathname, { ...options, useCache: false });
    if (!found?.stream) return null;
    return (await new Response(found.stream).json()) as T;
  }

  const writeJson = (pathname: string, value: unknown) =>
    put(pathname, JSON.stringify(value), {
      ...options,
      contentType: "application/json",
      allowOverwrite: true,
    });

  return {
    async insertRecording(recording) {
      const document: Document = { ...recording, comments: [] };
      await Promise.all([
        put(documentPath(recording.id), JSON.stringify(document), {
          ...options,
          contentType: "application/json",
        }),
        put(ownerFolder(recording.ownerId) + recording.id, recording.id, options),
      ]);
    },

    findRecording: read,

    async listRecordings(ownerId) {
      const prefix = ownerFolder(ownerId);
      const { blobs } = await list({ token, prefix, limit: 200 });
      const found = await Promise.all(
        blobs.map((blob) => read(blob.pathname.slice(prefix.length))),
      );
      return found
        .filter((document) => document !== null)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    updateRecording: (id, changes) => change(id, (current) => ({ ...current, ...changes })),

    deleteRecording: ({ id, ownerId }) =>
      del([documentPath(id), ownerFolder(ownerId) + id], { token }),

    async changeOwner(recording, ownerId) {
      await change(recording.id, (current) => ({ ...current, ownerId }));
      await put(ownerFolder(ownerId) + recording.id, recording.id, options);
      await del(ownerFolder(recording.ownerId) + recording.id, { token });
    },

    insertComment: (recordingId, comment) =>
      change(recordingId, (current) => ({
        ...current,
        comments: [...current.comments, comment],
      })),

    async listComments(recordingId) {
      const comments = (await read(recordingId))?.comments ?? [];
      return comments.sort((a, b) => a.atMs - b.atMs);
    },

    findAccount: (userId) => readJson<Account>(accountPath(userId)),

    saveAccount: async (account) => {
      await writeJson(accountPath(account.userId), account);
    },

    putTemporary: async (key, value, ttlMs) => {
      await writeJson(temporaryPath(key), { value, expiresAt: Date.now() + ttlMs });
    },

    async takeTemporary<T>(key: string) {
      const kept = await readJson<{ value: T; expiresAt: number }>(temporaryPath(key));
      if (!kept) return null;
      await del(temporaryPath(key), { token });
      return kept.expiresAt > Date.now() ? kept.value : null;
    },
  };
}

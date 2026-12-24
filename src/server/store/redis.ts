import "server-only";
import { Redis } from "@upstash/redis";
import type { Comment } from "@/lib/recording";
import type { Account, Store, StoredRecording } from "./types";

/**
 * Blimp's own records in Upstash Redis: recordings, comments, accounts and small documents.
 * The video files themselves live in each person's storage, never here. Every value is JSON
 * kept as a string, so a change can check nobody else saved in between.
 */

const MAX_ATTEMPTS = 25;
/** A short random wait between tries, so savers that collided don't collide again. */
const pause = (attempt: number) =>
  new Promise((resolve) => setTimeout(resolve, Math.random() * 15 * Math.min(attempt, 6)));
const recordingKey = (id: string) => `rec:${id}`;
/** The ids of someone's recordings, so a library reads only its own. */
const ownerKey = (ownerId: string) => `owner:${ownerId}`;
const commentsKey = (recordingId: string) => `comments:${recordingId}`;
const accountKey = (userId: string) => `account:${userId}`;
const temporaryKey = (key: string) => `tmp:${key}`;
const docKey = (name: string) => `doc:${name}`;

/**
 * Saves `next` only if the value is still `expected` (an empty string meaning there was none),
 * and deletes it when `next` is empty. Runs on the server in one step, so it can't interleave.
 */
const COMPARE_AND_SET = `
local current = redis.call('GET', KEYS[1])
if (current == false and ARGV[1] == '') or current == ARGV[1] then
  if ARGV[2] == '' then redis.call('DEL', KEYS[1]) else redis.call('SET', KEYS[1], ARGV[2]) end
  return 1
end
return 0`;

export function createRedisStore({ url, token }: { url: string; token: string }): Store {
  // Values stay strings, so they compare exactly in COMPARE_AND_SET.
  const redis = new Redis({ url, token, automaticDeserialization: false });

  async function readJson<T>(key: string) {
    const raw = await redis.get<string>(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  /** Changes a value from what it is now, trying again if someone else saved in between. */
  async function change<T>(key: string, next: (current: T | null) => T | null) {
    for (let attempt = 1; ; attempt++) {
      const before = (await redis.get<string>(key)) ?? "";
      const changed = next(before ? (JSON.parse(before) as T) : null);
      const after = changed === null ? "" : JSON.stringify(changed);
      const saved = await redis.eval<[string, string], number>(
        COMPARE_AND_SET,
        [key],
        [before, after],
      );
      if (Number(saved) === 1) return changed;
      if (attempt === MAX_ATTEMPTS) throw new Error("Too many people saved at once. Try again.");
      await pause(attempt);
    }
  }

  async function changeRecording(
    id: string,
    next: (current: StoredRecording) => StoredRecording,
  ): Promise<StoredRecording | null> {
    let missing = false;
    const changed = await change<StoredRecording>(recordingKey(id), (current) => {
      if (!current) {
        missing = true;
        return null;
      }
      return next(current);
    });
    return missing ? null : changed;
  }

  return {
    async insertRecording(recording) {
      await redis
        .pipeline()
        .set(recordingKey(recording.id), JSON.stringify(recording))
        .sadd(ownerKey(recording.ownerId), recording.id)
        .exec();
    },

    findRecording: (id) => readJson<StoredRecording>(recordingKey(id)),

    async listRecordings(ownerId) {
      const ids = await redis.smembers(ownerKey(ownerId));
      if (ids.length === 0) return [];
      const raw = await redis.mget<(string | null)[]>(...ids.map(recordingKey));
      return raw
        .filter((value): value is string => Boolean(value))
        .map((value) => JSON.parse(value) as StoredRecording)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async updateRecording(id, changes) {
      await changeRecording(id, (current) => ({ ...current, ...changes }));
    },

    async deleteRecording({ id, ownerId }) {
      await redis
        .pipeline()
        .del(recordingKey(id), commentsKey(id))
        .srem(ownerKey(ownerId), id)
        .exec();
    },

    async changeOwner(recording, ownerId) {
      await changeRecording(recording.id, (current) => ({ ...current, ownerId }));
      await redis
        .pipeline()
        .sadd(ownerKey(ownerId), recording.id)
        .srem(ownerKey(recording.ownerId), recording.id)
        .exec();
    },

    async insertComment(recordingId, comment) {
      await redis.rpush(commentsKey(recordingId), JSON.stringify(comment));
    },

    async listComments(recordingId) {
      const raw = await redis.lrange<string>(commentsKey(recordingId), 0, -1);
      return raw.map((value) => JSON.parse(value) as Comment).sort((a, b) => a.atMs - b.atMs);
    },

    findAccount: (userId) => readJson<Account>(accountKey(userId)),

    async saveAccount(account) {
      await redis.set(accountKey(account.userId), JSON.stringify(account));
    },

    async putTemporary(key, value, ttlMs) {
      await redis.set(temporaryKey(key), JSON.stringify(value), {
        px: Math.max(1, Math.round(ttlMs)),
      });
    },

    async takeTemporary<T>(key: string) {
      const raw = await redis.getdel<string>(temporaryKey(key));
      return raw ? (JSON.parse(raw) as T) : null;
    },

    changeRecording,

    readDoc: <T>(name: string) => readJson<T>(docKey(name)),

    changeDoc: <T>(name: string, next: (current: T | null) => T | null) =>
      change<T>(docKey(name), next),
  };
}

import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { Comment } from "@/lib/recording";
import { localDataDir } from "../config";
import type { Account, Store, StoredRecording } from "./types";

const recordingsDir = path.join(localDataDir, "recordings");
const commentsDir = path.join(localDataDir, "comments");
const accountsDir = path.join(localDataDir, "accounts");
const temporaryDir = path.join(localDataDir, "temporary");
const docsDir = path.join(localDataDir, "docs");
/** A document's file. Each part of its name is made safe on its own, so it can't climb out. */
const docFile = (name: string) => path.join(docsDir, ...name.split("/").map(safeName)) + ".json";
/** Clerk user ids and our own keys are letters, digits, _ and -, so they're safe as names. */
const safeName = (name: string) => name.replace(/[^\w-]/g, "_");

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Writes beside the target then renames, so a reader never sees half a file. */
async function writeJson(file: string, value: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const draft = `${file}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(draft, JSON.stringify(value, null, 2));
  await fs.rename(draft, file);
}

const recordingFile = (id: string) => path.join(recordingsDir, `${id}.json`);
const commentsFile = (id: string) => path.join(commentsDir, `${id}.json`);

/** Changes run one at a time, so two at once can't overwrite each other. */
let lastChange: Promise<unknown> = Promise.resolve();
function inTurn(change: () => Promise<void>) {
  const result = lastChange.then(change);
  lastChange = result.catch(() => undefined);
  return result;
}

/** JSON files on disk, so the app runs with no accounts or keys. */
export const localStore: Store = {
  insertRecording: (recording) => writeJson(recordingFile(recording.id), recording),

  findRecording: (id) => readJson<StoredRecording>(recordingFile(id)),

  async listRecordings(ownerId) {
    await fs.mkdir(recordingsDir, { recursive: true });
    const files = (await fs.readdir(recordingsDir)).filter((name) => name.endsWith(".json"));
    const all = await Promise.all(
      files.map((name) => readJson<StoredRecording>(path.join(recordingsDir, name))),
    );
    return all
      .filter((recording) => recording !== null)
      .filter((recording) => recording.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  updateRecording: (id, changes) =>
    inTurn(async () => {
      const recording = await readJson<StoredRecording>(recordingFile(id));
      if (recording) await writeJson(recordingFile(id), { ...recording, ...changes });
    }),

  async deleteRecording({ id }) {
    await fs.rm(recordingFile(id), { force: true });
    await fs.rm(commentsFile(id), { force: true });
  },

  changeOwner: ({ id }, ownerId) =>
    inTurn(async () => {
      const recording = await readJson<StoredRecording>(recordingFile(id));
      if (recording) await writeJson(recordingFile(id), { ...recording, ownerId });
    }),

  insertComment: (recordingId, comment) =>
    inTurn(async () => {
      const comments = (await readJson<Comment[]>(commentsFile(recordingId))) ?? [];
      await writeJson(commentsFile(recordingId), [...comments, comment]);
    }),

  async listComments(recordingId) {
    const comments = (await readJson<Comment[]>(commentsFile(recordingId))) ?? [];
    return comments.sort((a, b) => a.atMs - b.atMs);
  },

  findAccount: (userId) => readJson<Account>(path.join(accountsDir, `${safeName(userId)}.json`)),

  saveAccount: (account) =>
    inTurn(() => writeJson(path.join(accountsDir, `${safeName(account.userId)}.json`), account)),

  putTemporary: (key, value, ttlMs) =>
    writeJson(path.join(temporaryDir, `${safeName(key)}.json`), {
      value,
      expiresAt: Date.now() + ttlMs,
    }),

  async takeTemporary<T>(key: string) {
    const file = path.join(temporaryDir, `${safeName(key)}.json`);
    const kept = await readJson<{ value: T; expiresAt: number }>(file);
    if (!kept) return null;
    await fs.rm(file, { force: true });
    return kept.expiresAt > Date.now() ? kept.value : null;
  },

  changeRecording: async (id, change) => {
    let result: StoredRecording | null = null;
    await inTurn(async () => {
      const recording = await readJson<StoredRecording>(recordingFile(id));
      if (!recording) return;
      result = change(recording);
      await writeJson(recordingFile(id), result);
    });
    return result;
  },

  readDoc: <T>(name: string) => readJson<T>(docFile(name)),

  async changeDoc<T>(name: string, change: (current: T | null) => T | null) {
    let result: T | null = null;
    await inTurn(async () => {
      result = change(await readJson<T>(docFile(name)));
      if (result === null) await fs.rm(docFile(name), { force: true });
      else await writeJson(docFile(name), result);
    });
    return result;
  },
};

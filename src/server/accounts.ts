import "server-only";
import { nanoid } from "nanoid";
import { exchangeCode, hasGoogle, revoke, accessToken } from "./google";
import { HttpError } from "./http";
import { seal, signToken, unseal } from "./secrets";
import { storage as blimpStorage } from "./storage";
import { createDriveStorage, createFolder, type DriveSettings } from "./storage/drive";
import { createS3Storage, endpointOf, type S3Settings } from "./storage/s3";
import type { VideoStorage } from "./storage/types";
import { type Account, type StorageConnection, store, type StoredRecording } from "./store";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/** What the browser may know about someone's storage: never the keys. */
export type PublicStorage = { id: string; kind: StorageConnection["kind"]; label: string };
export type PublicAccount = {
  storage: PublicStorage | null;
  /** Whether this site can offer Google Drive at all. */
  canUseDrive: boolean;
};

export async function getAccount(userId: string): Promise<Account> {
  return (await store.findAccount(userId)) ?? { userId, connections: [], activeId: null };
}

const active = (account: Account) =>
  account.connections.find((connection) => connection.id === account.activeId) ?? null;

export function toPublicAccount(account: Account): PublicAccount {
  const connection = active(account);
  return {
    storage: connection && { id: connection.id, kind: connection.kind, label: connection.label },
    canUseDrive: hasGoogle,
  };
}

function open(connection: StorageConnection, siteOrigin: string): VideoStorage {
  if (connection.kind === "s3") return createS3Storage(unseal<S3Settings>(connection.secret));
  return createDriveStorage(unseal<DriveSettings>(connection.secret), {
    siteOrigin,
    streamUrl: (key) => `/api/drive/${key}?t=${signToken({ key }, SIX_HOURS_MS)}`,
  });
}

/** Where a recording's files are. Videos from before accounts stay in Blimp's own storage. */
export async function storageFor(recording: StoredRecording, siteOrigin = "") {
  if (!recording.storageId) return blimpStorage;
  const account = await getAccount(recording.ownerId);
  const connection = account.connections.find(({ id }) => id === recording.storageId);
  if (!connection) {
    throw new HttpError(410, "The storage this video was saved to has been disconnected.");
  }
  return open(connection, siteOrigin);
}

/** Drive files are private, so the player streams them through us with a signed link. */
export async function driveStreamFor(recording: StoredRecording) {
  const storage = await storageFor(recording);
  if (!("stream" in storage)) throw new HttpError(404, "There's no such file.");
  return storage as ReturnType<typeof createDriveStorage>;
}

/** The person's chosen storage, or null when they haven't connected any. */
export async function activeStorage(userId: string, siteOrigin: string) {
  const connection = active(await getAccount(userId));
  return connection && { storageId: connection.id, storage: open(connection, siteOrigin) };
}

/** Where a new recording goes. Recording waits until some storage is connected. */
export async function storageForNew(userId: string, siteOrigin: string) {
  const connection = active(await getAccount(userId));
  if (!connection) {
    throw new HttpError(
      409,
      "Screenshots are saved to your own storage. Connect Google Drive or a storage bucket to take one.",
    );
  }
  return { storageId: connection.id, storage: open(connection, siteOrigin) };
}

async function addConnection(
  userId: string,
  connection: Omit<StorageConnection, "id" | "createdAt">,
) {
  const account = await getAccount(userId);
  const added = { ...connection, id: nanoid(10), createdAt: new Date().toISOString() };
  await store.saveAccount({
    ...account,
    connections: [...account.connections, added],
    activeId: added.id,
  });
  return toPublicAccount({
    ...account,
    connections: [...account.connections, added],
    activeId: added.id,
  });
}

function describeEndpoint(settings: S3Settings) {
  const host = new URL(endpointOf(settings)).hostname;
  if (host.endsWith("r2.cloudflarestorage.com")) return "Cloudflare R2";
  if (host.endsWith("backblazeb2.com")) return "Backblaze B2";
  if (host.endsWith("wasabisys.com")) return "Wasabi";
  if (host.endsWith("amazonaws.com")) return "Amazon S3";
  return host;
}

/** Tries the bucket before saving, so a typo shows up now and not halfway through a take. */
export async function connectS3(userId: string, settings: S3Settings, siteOrigin: string) {
  try {
    new URL(endpointOf(settings));
  } catch {
    throw new HttpError(400, "That endpoint isn't a web address. It starts with https://");
  }
  let check: { cors: boolean };
  try {
    check = await createS3Storage(settings).check(siteOrigin);
  } catch (error) {
    throw new HttpError(
      400,
      `Blimp couldn't use that bucket. ${error instanceof Error ? error.message : ""}`.trim(),
    );
  }
  const account = await addConnection(userId, {
    kind: "s3",
    label: `${settings.bucket} on ${describeEndpoint(settings)}`,
    secret: seal(settings),
  });
  return { account, corsSet: check.cors };
}

/** The page Google sends people back to. It must match the one registered with Google. */
export const googleCallback = (siteOrigin: string) => `${siteOrigin}/api/storage/google/callback`;

export async function connectDrive(userId: string, code: string, siteOrigin: string) {
  const { refreshToken, email } = await exchangeCode(code, googleCallback(siteOrigin));
  const folderId = await createFolder(await accessToken(refreshToken));
  return addConnection(userId, {
    kind: "drive",
    label: email,
    secret: seal({ refreshToken, folderId } satisfies DriveSettings),
  });
}

/** Forgets the keys. Videos saved there stop playing, which the settings page warns about. */
export async function disconnect(userId: string, id: string) {
  const account = await getAccount(userId);
  const connection = account.connections.find((item) => item.id === id);
  if (!connection) throw new HttpError(404, "That storage isn't connected.");
  if (connection.kind === "drive") {
    await revoke(unseal<DriveSettings>(connection.secret).refreshToken);
  }
  const connections = account.connections.filter((item) => item.id !== id);
  const next = {
    ...account,
    connections,
    activeId: account.activeId === id ? null : account.activeId,
  };
  await store.saveAccount(next);
  return toPublicAccount(next);
}

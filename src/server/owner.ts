import "server-only";
import { auth } from "@clerk/nextjs/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { STORAGE_NAME } from "@/lib/storage-name";
import { HttpError } from "./http";
import { store } from "./store";

/** The signed-in person's Clerk id, or null. Recordings belong to this id. */
export async function getOwnerId() {
  return (await auth()).userId ?? null;
}

export async function requireOwnerId() {
  const userId = await getOwnerId();
  if (!userId) throw new HttpError(401, "Sign in to Blimp first.");
  return userId;
}

/**
 * Before accounts, a random id in this cookie marked a browser's recordings. The first time
 * that browser signs in, they move to the account. Safe to run again: nothing is left to move.
 */
const LEGACY_COOKIE = `${STORAGE_NAME}_owner`;

export async function claimLegacyRecordings(userId: string) {
  const jar = await cookies();
  const legacyId = jar.get(LEGACY_COOKIE)?.value;
  if (!legacyId || legacyId === userId) return;
  for (const recording of await store.listRecordings(legacyId)) {
    await store.changeOwner(recording, userId);
  }
  try {
    jar.delete(LEGACY_COOKIE);
  } catch {
    // Pages can't change cookies, only actions and routes. It's harmless to keep.
  }
}

/** This site's own address, as the browser or the desktop app sees it. */
export async function siteOrigin() {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol =
    list.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${protocol}://${host}`;
}

/** The signed-in person's id, or a trip to Blimp's own sign-in page that comes back here. */
export async function signedInOrRedirect(returnTo: string) {
  const userId = await getOwnerId();
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return userId;
}

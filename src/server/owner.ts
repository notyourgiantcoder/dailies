import "server-only";
import { cookies } from "next/headers";
import { nanoid } from "nanoid";
import { STORAGE_NAME } from "@/lib/storage-name";

/**
 * There are no accounts. A random id in an HTTP-only cookie marks which
 * recordings belong to this browser.
 */
const COOKIE = `${STORAGE_NAME}_owner`;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getOwnerId() {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

export async function getOrCreateOwnerId() {
  const existing = await getOwnerId();
  if (existing) return existing;

  const ownerId = nanoid(32);
  (await cookies()).set(COOKIE, ownerId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    maxAge: ONE_YEAR_SECONDS,
    path: "/",
  });
  return ownerId;
}

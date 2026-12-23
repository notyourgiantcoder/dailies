import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { localDataDir } from "./config";
import { HttpError } from "./http";

/**
 * People's storage keys and Drive tokens are kept encrypted with this, and short-lived links
 * are signed with it. On a server it must come from BLIMP_SECRET_KEY: 32 random bytes in
 * base64, made with `openssl rand -base64 32`. On your own computer one is made for you.
 */
function loadKey() {
  const fromEnv = process.env.BLIMP_SECRET_KEY?.trim();
  if (fromEnv) {
    const key = Buffer.from(fromEnv, "base64");
    if (key.length !== 32) throw new Error("BLIMP_SECRET_KEY must be 32 bytes, in base64.");
    return key;
  }
  if (process.env.VERCEL) throw new Error("Set BLIMP_SECRET_KEY before connecting storage.");
  const file = path.join(localDataDir, "secret.key");
  if (!existsSync(file)) {
    mkdirSync(localDataDir, { recursive: true });
    writeFileSync(file, randomBytes(32).toString("base64"), { mode: 0o600 });
  }
  return Buffer.from(readFileSync(file, "utf8").trim(), "base64");
}

let key: Buffer | undefined;
const secretKey = () => (key ??= loadKey());

/** AES-256-GCM, so a changed or swapped value fails to open instead of opening wrong. */
export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}

export function unseal<T>(sealed: string): T {
  const [iv, tag, body] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", secretKey(), iv);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8"));
}

const mac = (text: string) => createHmac("sha256", secretKey()).update(text).digest("base64url");

/** A tamper-proof value that stops working after `ttlMs`, for links and OAuth state. */
export function signToken(payload: Record<string, unknown>, ttlMs: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs })).toString(
    "base64url",
  );
  return `${body}.${mac(body)}`;
}

export function readToken<T>(token: string | null): T {
  const [body, signature] = (token ?? "").split(".");
  const expected = body ? mac(body) : "";
  const isGenuine =
    Boolean(signature) &&
    signature.length === expected.length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!isGenuine) throw new HttpError(403, "That link isn't valid.");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (typeof payload.exp !== "number" || payload.exp < Date.now()) {
    throw new HttpError(403, "That link has expired. Start again.");
  }
  return payload as T;
}

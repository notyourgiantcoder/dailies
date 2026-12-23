import { createHash } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, parseBody, route } from "@/server/http";
import { requireOwnerId } from "@/server/owner";
import { store } from "@/server/store";

/**
 * Signing the desktop app in through the browser, the way Loom and Cap do. Google won't show
 * its sign-in inside an app window, and a password manager lives in the browser anyway.
 *
 * 1. The app makes a long random code and opens /desktop/connect?code=… in the browser.
 * 2. Signed in there, the person agrees, and the browser POSTs the code here. We keep a
 *    one-time Clerk sign-in token under it for two minutes.
 * 3. The app polls with GET until the token is there, then signs itself in with it.
 */
const codeSchema = z.object({ code: z.string().regex(/^[\w-]{32,64}$/) });
const slot = (code: string) => `handoff-${createHash("sha256").update(code).digest("hex")}`;
const TWO_MINUTES_MS = 2 * 60 * 1000;

export const POST = route(async (request) => {
  const userId = await requireOwnerId();
  const { code } = await parseBody(request, codeSchema);
  const { token } = await (
    await clerkClient()
  ).signInTokens.createSignInToken({
    userId,
    expiresInSeconds: 120,
  });
  await store.putTemporary(slot(code), token, TWO_MINUTES_MS);
  return NextResponse.json({ ok: true });
});

export const GET = route(async (request) => {
  const parsed = codeSchema.safeParse({ code: new URL(request.url).searchParams.get("code") });
  if (!parsed.success) throw new HttpError(400, "That code isn't valid.");
  const ticket = await store.takeTemporary<string>(slot(parsed.data.code));
  // 204 means "not yet": the person hasn't agreed in the browser so far.
  if (!ticket) return new Response(null, { status: 204 });
  return NextResponse.json({ ticket });
});

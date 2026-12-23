import { NextResponse } from "next/server";
import { googleCallback } from "@/server/accounts";
import { consentUrl, hasGoogle } from "@/server/google";
import { HttpError, route } from "@/server/http";
import { requireOwnerId, siteOrigin } from "@/server/owner";
import { signToken } from "@/server/secrets";

const TEN_MINUTES_MS = 10 * 60 * 1000;

/**
 * The address of Google's consent page. The state says who asked, so the link also works in
 * a browser that isn't signed in to Blimp, which is where the desktop app opens it.
 */
export const POST = route(async () => {
  const userId = await requireOwnerId();
  if (!hasGoogle) throw new HttpError(503, "Google Drive isn't set up on this site yet.");
  const origin = await siteOrigin();
  const state = signToken({ userId }, TEN_MINUTES_MS);
  return NextResponse.json({ url: consentUrl(state, googleCallback(origin)) });
});

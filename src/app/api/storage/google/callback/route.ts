import { NextResponse } from "next/server";
import { connectDrive } from "@/server/accounts";
import { HttpError } from "@/server/http";
import { siteOrigin } from "@/server/owner";
import { readToken } from "@/server/secrets";

/** Google sends people here after they agree. Ends on a page that says what happened. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = await siteOrigin();
  const done = (outcome: string) =>
    NextResponse.redirect(new URL(`/settings/connected?${outcome}`, origin));
  try {
    if (url.searchParams.get("error")) return done("error=cancelled");
    const { userId } = readToken<{ userId: string }>(url.searchParams.get("state"));
    const code = url.searchParams.get("code");
    if (!code) return done("error=cancelled");
    await connectDrive(userId, code, origin);
    return done("kind=drive");
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    const message = error instanceof HttpError ? error.message : "Something broke. Try again.";
    return done(`error=${encodeURIComponent(message)}`);
  }
}

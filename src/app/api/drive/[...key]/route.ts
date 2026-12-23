import { driveStreamFor } from "@/server/accounts";
import { HttpError, route } from "@/server/http";
import { readToken } from "@/server/secrets";
import { store } from "@/server/store";

type Context = { params: Promise<{ key: string[] }> };

/**
 * Plays a video kept in someone's Google Drive. The files stay private there, so only links
 * this site signed, for that one file and for a few hours, are let through.
 */
export const GET = route<Context>(async (request, { params }) => {
  const key = (await params).key.join("/");
  const signed = readToken<{ key: string }>(new URL(request.url).searchParams.get("t"));
  if (signed.key !== key) throw new HttpError(403, "That link isn't valid.");
  const recording = await store.findRecording(key.split("/")[0]);
  if (!recording) throw new HttpError(404, "This recording doesn't exist.");
  const drive = await driveStreamFor(recording);
  return drive.stream(key, request.headers.get("range"));
});

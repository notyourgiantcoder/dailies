import { NextResponse } from "next/server";
import { AUDIO_TYPES, MAX_AUDIO_BYTES } from "@/lib/recording";
import { startNotes } from "@/server/ai";
import { HttpError, type IdContext, route } from "@/server/http";

/** Gives the server the speech to make notes from. An empty body tries again with the last one. */
export const POST = route<IdContext>(async (request, { params }) => {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim();
  const audio = await request.arrayBuffer();
  if (audio.byteLength > MAX_AUDIO_BYTES) throw new HttpError(413, "That audio is too long.");
  if (audio.byteLength > 0 && !AUDIO_TYPES.includes(type)) {
    throw new HttpError(415, "Send WebM, MP4 or Ogg audio.");
  }
  const notes = await startNotes((await params).id, audio.byteLength > 0 ? audio : null, type);
  return NextResponse.json(notes, { status: 202 });
});

import { NextResponse } from "next/server";
import { createPlaylistSchema } from "@/lib/playlists";
import { parseBody, route } from "@/server/http";
import { createPlaylist, listPlaylists } from "@/server/playlists";

export const GET = route(async () => NextResponse.json(await listPlaylists()));

export const POST = route(async (request) => {
  const { name, recordingId } = await parseBody(request, createPlaylistSchema);
  return NextResponse.json(await createPlaylist(name, recordingId), { status: 201 });
});

import { NextResponse } from "next/server";
import { updatePlaylistSchema } from "@/lib/playlists";
import { parseBody, route } from "@/server/http";
import { deletePlaylist, updatePlaylist } from "@/server/playlists";

type Context = { params: Promise<{ playlistId: string }> };

/** Renames it, or puts a video in or takes one out. */
export const PATCH = route<Context>(async (request, { params }) => {
  const change = await parseBody(request, updatePlaylistSchema);
  return NextResponse.json(await updatePlaylist((await params).playlistId, change));
});

export const DELETE = route<Context>(async (_request, { params }) =>
  NextResponse.json(await deletePlaylist((await params).playlistId)),
);

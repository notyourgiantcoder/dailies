import { NextResponse } from "next/server";
import { route } from "@/server/http";
import { listTags } from "@/server/playlists";

/** Every tag on the signed-in person's videos. */
export const GET = route(async () => NextResponse.json(await listTags()));

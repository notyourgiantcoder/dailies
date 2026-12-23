import { NextResponse } from "next/server";
import { completeSchema } from "@/lib/recording";
import { type IdContext, parseBody, route } from "@/server/http";
import { completeRecording } from "@/server/recordings";

export const POST = route<IdContext>(async (request, { params }) => {
  const input = await parseBody(request, completeSchema);
  return NextResponse.json(await completeRecording((await params).id, input));
});

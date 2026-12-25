import { NextResponse } from "next/server";
import { createRecordingSchema } from "@/lib/recording";
import { freshJson, parseBody, route } from "@/server/http";
import { createRecording, listOwnRecordings } from "@/server/recordings";

/** The signed-in person's own videos and screenshots, newest first. */
export const GET = route(async () => freshJson(await listOwnRecordings()));

export const POST = route(async (request) => {
  const input = await parseBody(request, createRecordingSchema);
  return NextResponse.json(await createRecording(input), { status: 201 });
});

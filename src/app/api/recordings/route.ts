import { NextResponse } from "next/server";
import { createRecordingSchema } from "@/lib/recording";
import { parseBody, route } from "@/server/http";
import { createRecording } from "@/server/recordings";

export const POST = route(async (request) => {
  const input = await parseBody(request, createRecordingSchema);
  return NextResponse.json(await createRecording(input), { status: 201 });
});

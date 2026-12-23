import { NextResponse } from "next/server";
import { updateRecordingSchema } from "@/lib/recording";
import { HttpError, type IdContext, parseBody, route } from "@/server/http";
import { deleteRecording, getRecording, updateRecording } from "@/server/recordings";

export const GET = route<IdContext>(async (_request, { params }) => {
  const found = await getRecording((await params).id);
  if (!found) throw new HttpError(404, "This recording doesn't exist.");
  return NextResponse.json(found.recording);
});

export const PATCH = route<IdContext>(async (request, { params }) => {
  const changes = await parseBody(request, updateRecordingSchema);
  await updateRecording((await params).id, changes);
  return new Response(null, { status: 204 });
});

export const DELETE = route<IdContext>(async (_request, { params }) => {
  await deleteRecording((await params).id);
  return new Response(null, { status: 204 });
});

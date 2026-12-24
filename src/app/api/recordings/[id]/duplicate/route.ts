import { NextResponse } from "next/server";
import { type IdContext, route } from "@/server/http";
import { duplicateRecording } from "@/server/recordings";

/** Makes a copy to change separately, with its own link. */
export const POST = route<IdContext>(async (_request, { params }) =>
  NextResponse.json(await duplicateRecording((await params).id), { status: 201 }),
);

import { NextResponse } from "next/server";
import { createCommentSchema } from "@/lib/recording";
import { type IdContext, parseBody, route } from "@/server/http";
import { addComment } from "@/server/recordings";

export const POST = route<IdContext>(async (request, { params }) => {
  const input = await parseBody(request, createCommentSchema);
  return NextResponse.json(await addComment((await params).id, input), { status: 201 });
});

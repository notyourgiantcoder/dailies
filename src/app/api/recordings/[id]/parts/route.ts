import { NextResponse } from "next/server";
import { signPartSchema } from "@/lib/recording";
import { type IdContext, parseBody, route } from "@/server/http";
import { signPart } from "@/server/recordings";

export const POST = route<IdContext>(async (request, { params }) => {
  const { track, partNumber } = await parseBody(request, signPartSchema);
  return NextResponse.json({ url: await signPart((await params).id, track, partNumber) });
});

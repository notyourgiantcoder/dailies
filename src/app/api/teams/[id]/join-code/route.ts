import { NextResponse } from "next/server";
import { type IdContext, route } from "@/server/http";
import { resetJoinCode } from "@/server/teams";

/** A new join link. The old one stops working. */
export const POST = route<IdContext>(async (_request, { params }) =>
  NextResponse.json(await resetJoinCode((await params).id)),
);

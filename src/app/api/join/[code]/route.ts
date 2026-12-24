import { NextResponse } from "next/server";
import { route } from "@/server/http";
import { joinWithCode } from "@/server/teams";

type Context = { params: Promise<{ code: string }> };

export const POST = route<Context>(async (_request, { params }) =>
  NextResponse.json(await joinWithCode((await params).code)),
);

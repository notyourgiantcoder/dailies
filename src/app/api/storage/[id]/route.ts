import { NextResponse } from "next/server";
import { disconnect } from "@/server/accounts";
import { route } from "@/server/http";
import { requireOwnerId } from "@/server/owner";

type Context = { params: Promise<{ id: string }> };

export const DELETE = route<Context>(async (_request, { params }) => {
  const userId = await requireOwnerId();
  return NextResponse.json(await disconnect(userId, (await params).id));
});

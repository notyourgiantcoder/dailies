import { NextResponse } from "next/server";
import { z } from "zod";
import { type IdContext, parseBody, route } from "@/server/http";
import { checkInLive, checkOutLive } from "@/server/recordings";

const bodySchema = z.object({
  since: z.number().int().min(0).default(0),
  /** Sent as the editor closes, often by `sendBeacon`. */
  leave: z.boolean().optional(),
});

/** An open editor checks in every few seconds: who else is here, and has the edit moved on? */
export const POST = route<IdContext>(async (request, { params }) => {
  const { id } = await params;
  const { since, leave } = await parseBody(request, bodySchema);
  if (leave) {
    await checkOutLive(id);
    return new Response(null, { status: 204 });
  }
  return NextResponse.json(await checkInLive(id, since));
});

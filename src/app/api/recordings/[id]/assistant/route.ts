import { NextResponse } from "next/server";
import { askSchema } from "@/lib/assistant";
import { askAssistant } from "@/server/assistant";
import { type IdContext, parseBody, route } from "@/server/http";

/** One message to the chat in Studio. Comes back with an answer and the edits to make. */
export const POST = route<IdContext>(async (request, { params }) => {
  const input = await parseBody(request, askSchema);
  return NextResponse.json(await askAssistant((await params).id, input));
});

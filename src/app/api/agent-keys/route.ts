import { NextResponse } from "next/server";
import { newAgentKeySchema } from "@/lib/agent-keys";
import { createAgentKey } from "@/server/agent-keys";
import { parseBody, route } from "@/server/http";

export const POST = route(async (request) => {
  const { name } = await parseBody(request, newAgentKeySchema);
  return NextResponse.json(await createAgentKey(name), { status: 201 });
});

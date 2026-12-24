import { z } from "zod";
import { parseBody, route } from "@/server/http";
import { answerInvite } from "@/server/teams";

type Context = { params: Promise<{ teamId: string }> };

export const POST = route<Context>(async (request, { params }) => {
  const { accept } = await parseBody(request, z.object({ accept: z.boolean() }));
  await answerInvite((await params).teamId, accept);
  return new Response(null, { status: 204 });
});

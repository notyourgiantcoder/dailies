import { z } from "zod";
import { type IdContext, parseBody, route } from "@/server/http";
import { shareWithTeam } from "@/server/teams";

const bodySchema = z.object({ teamId: z.string().min(1).max(32).nullable() });

/** Shares a video with one of its owner's teams, or stops sharing it with null. */
export const PUT = route<IdContext>(async (request, { params }) => {
  const { teamId } = await parseBody(request, bodySchema);
  await shareWithTeam((await params).id, teamId);
  return new Response(null, { status: 204 });
});

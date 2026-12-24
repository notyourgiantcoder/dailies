import { route } from "@/server/http";
import { removeMember } from "@/server/teams";

type Context = { params: Promise<{ id: string; userId: string }> };

/** Removes someone, or, for your own id, leaves the team. */
export const DELETE = route<Context>(async (_request, { params }) => {
  const { id, userId } = await params;
  await removeMember(id, userId);
  return new Response(null, { status: 204 });
});

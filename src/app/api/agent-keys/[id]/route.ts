import { removeAgentKey } from "@/server/agent-keys";
import { type IdContext, route } from "@/server/http";

export const DELETE = route<IdContext>(async (_request, { params }) => {
  await removeAgentKey((await params).id);
  return new Response(null, { status: 204 });
});

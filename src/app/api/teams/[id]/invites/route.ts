import { inviteSchema } from "@/lib/team";
import { type IdContext, parseBody, route } from "@/server/http";
import { cancelInvite, inviteToTeam } from "@/server/teams";

export const POST = route<IdContext>(async (request, { params }) => {
  const { email } = await parseBody(request, inviteSchema);
  await inviteToTeam((await params).id, email);
  return new Response(null, { status: 204 });
});

export const DELETE = route<IdContext>(async (request, { params }) => {
  const { email } = await parseBody(request, inviteSchema);
  await cancelInvite((await params).id, email);
  return new Response(null, { status: 204 });
});

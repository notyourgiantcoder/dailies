import { NextResponse } from "next/server";
import { z } from "zod";
import { teamNameSchema } from "@/lib/team";
import { type IdContext, parseBody, route } from "@/server/http";
import { deleteTeam, getTeam, renameTeam } from "@/server/teams";

export const GET = route<IdContext>(async (_request, { params }) =>
  NextResponse.json(await getTeam((await params).id)),
);

export const PATCH = route<IdContext>(async (request, { params }) => {
  const { name } = await parseBody(request, z.object({ name: teamNameSchema }));
  await renameTeam((await params).id, name);
  return new Response(null, { status: 204 });
});

export const DELETE = route<IdContext>(async (_request, { params }) => {
  await deleteTeam((await params).id);
  return new Response(null, { status: 204 });
});

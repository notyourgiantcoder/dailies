import { NextResponse } from "next/server";
import { z } from "zod";
import { teamNameSchema } from "@/lib/team";
import { parseBody, route } from "@/server/http";
import { createTeam, listMyTeams } from "@/server/teams";

export const GET = route(async () => NextResponse.json(await listMyTeams()));

export const POST = route(async (request) => {
  const { name } = await parseBody(request, z.object({ name: teamNameSchema }));
  return NextResponse.json(await createTeam(name), { status: 201 });
});

import { seenSchema } from "@/lib/fresh";
import { freshJson, type IdContext, parseQuery, route } from "@/server/http";
import { freshTeam } from "@/server/teams";

/** An open team page asks every few seconds whether anyone joined, left or was invited. */
export const GET = route<IdContext>(async (request, { params }) =>
  freshJson(await freshTeam((await params).id, parseQuery(request, seenSchema).people)),
);

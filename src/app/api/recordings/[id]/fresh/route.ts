import { seenSchema } from "@/lib/fresh";
import { freshJson, type IdContext, parseQuery, route } from "@/server/http";
import { freshVideo } from "@/server/recordings";

/** An open page asks every few seconds: any new comments, reactions or people? */
export const GET = route<IdContext>(async (request, { params }) =>
  freshJson(await freshVideo((await params).id, parseQuery(request, seenSchema))),
);

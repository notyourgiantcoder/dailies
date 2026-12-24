import { reactionSchema } from "@/lib/reactions";
import { type IdContext, parseBody, route } from "@/server/http";
import { addReaction } from "@/server/reactions";
import { mayJoinIn } from "@/server/recordings";

export const POST = route<IdContext>(async (request, { params }) => {
  const reaction = await parseBody(request, reactionSchema);
  await addReaction((await params).id, reaction, (recording) => mayJoinIn(recording, "reactions"));
  return new Response(null, { status: 204 });
});

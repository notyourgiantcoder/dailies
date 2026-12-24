import { NextResponse } from "next/server";
import { inviteSchema } from "@/lib/team";
import { type IdContext, parseBody, route } from "@/server/http";
import { accessFor, cancelVideoInvite, inviteToVideo } from "@/server/teams";

/** Who can edit the video, for its owner and their team. */
export const GET = route<IdContext>(async (_request, { params }) =>
  NextResponse.json(await accessFor((await params).id)),
);

/** Invites someone to edit it too. */
export const POST = route<IdContext>(async (request, { params }) => {
  const { email } = await parseBody(request, inviteSchema);
  return NextResponse.json(await inviteToVideo((await params).id, email));
});

export const DELETE = route<IdContext>(async (request, { params }) => {
  const { email } = await parseBody(request, inviteSchema);
  return NextResponse.json(await cancelVideoInvite((await params).id, email));
});

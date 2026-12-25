import { freshJson, route } from "@/server/http";
import { myInvites } from "@/server/teams";

/** Invites waiting for the signed-in person. */
export const GET = route(async () => freshJson(await myInvites()));

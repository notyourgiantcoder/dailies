import { after, NextResponse } from "next/server";
import { s3SettingsSchema } from "@/lib/storage";
import { connectS3 } from "@/server/accounts";
import { parseBody, route } from "@/server/http";
import { requireOwnerId, siteOrigin } from "@/server/owner";
import { moveTrialsHome } from "@/server/trials";

export const POST = route(async (request) => {
  const userId = await requireOwnerId();
  const settings = await parseBody(request, s3SettingsSchema);
  const origin = await siteOrigin();
  const connected = await connectS3(userId, settings, origin);
  // Free videos move to the new bucket once the answer is sent.
  after(() => moveTrialsHome(userId, origin).catch((error) => console.error(error)));
  return NextResponse.json(connected, { status: 201 });
});

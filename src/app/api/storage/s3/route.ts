import { NextResponse } from "next/server";
import { s3SettingsSchema } from "@/lib/storage";
import { connectS3 } from "@/server/accounts";
import { parseBody, route } from "@/server/http";
import { requireOwnerId, siteOrigin } from "@/server/owner";

export const POST = route(async (request) => {
  const userId = await requireOwnerId();
  const settings = await parseBody(request, s3SettingsSchema);
  return NextResponse.json(await connectS3(userId, settings, await siteOrigin()), { status: 201 });
});

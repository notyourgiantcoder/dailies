import { NextResponse } from "next/server";
import { readImage, route } from "@/server/http";
import { createScreenshot } from "@/server/recordings";

export const POST = route(async (request) => {
  const { image, type } = await readImage(request);
  const isPrivate = new URL(request.url).searchParams.has("private");
  return NextResponse.json(await createScreenshot(image, type, isPrivate), { status: 201 });
});

import { NextResponse } from "next/server";
import { readImage, route } from "@/server/http";
import { createScreenshot } from "@/server/recordings";

export const POST = route(async (request) => {
  const { image, type } = await readImage(request);
  return NextResponse.json(await createScreenshot(image, type), { status: 201 });
});

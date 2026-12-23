import { NextResponse } from "next/server";
import { imageKindSchema } from "@/lib/recording";
import { HttpError, readImage, route } from "@/server/http";
import { saveImage } from "@/server/recordings";

type Context = { params: Promise<{ id: string; kind: string }> };

export const PUT = route<Context>(async (request, { params }) => {
  const { id, kind } = await params;
  const known = imageKindSchema.safeParse(kind);
  if (!known.success) throw new HttpError(404, "There's no such picture.");
  const { image, type } = await readImage(request);
  return NextResponse.json(await saveImage(id, known.data, image, type));
});

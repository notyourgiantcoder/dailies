import { signPartSchema } from "@/lib/recording";
import { r2Config } from "@/server/config";
import { HttpError, route } from "@/server/http";
import { isSafeKey, readVideo, writePart } from "@/server/storage/local";

type Context = { params: Promise<{ key: string[] }> };

/** Stands in for R2 when no keys are set. Switched off as soon as R2 is configured. */
async function readKey({ params }: Context) {
  const key = (await params).key.join("/");
  if (r2Config || !isSafeKey(key)) throw new HttpError(404, "Not found.");
  return key;
}

export const PUT = route<Context>(async (request, context) => {
  const key = await readKey(context);
  const part = signPartSchema.shape.partNumber.safeParse(
    Number(new URL(request.url).searchParams.get("part")),
  );
  if (!part.success || !request.body) throw new HttpError(400, "That part isn't valid.");
  await writePart(key, part.data, request.body);
  return new Response(null, { status: 200 });
});

export const GET = route<Context>(async (request, context) =>
  readVideo(await readKey(context), request.headers.get("range")),
);

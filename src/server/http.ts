import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/recording";

/** An error whose message is safe to show to the person using the app. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  const body = await request.json().catch(() => null);
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message ?? "That request isn't valid.");
  }
  return result.data;
}

export async function readImage(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!IMAGE_TYPES.includes(type)) throw new HttpError(415, "Send a PNG, JPEG or WebP picture.");
  const image = await request.arrayBuffer();
  if (image.byteLength === 0) throw new HttpError(400, "That picture is empty.");
  if (image.byteLength > MAX_IMAGE_BYTES) throw new HttpError(413, "That picture is too big.");
  return { image, type };
}

/** Wraps a route so every failure comes back as `{ error }` with the right status. */
export function route<Context>(handler: (request: Request, context: Context) => Promise<Response>) {
  return async (request: Request, context: Context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error(error);
      return NextResponse.json(
        { error: "Something broke on our side. Try again." },
        { status: 500 },
      );
    }
  };
}

export type IdContext = { params: Promise<{ id: string }> };

import { mediaKindSchema, trackKindSchema } from "@/lib/recording";
import { HttpError, route } from "@/server/http";
import { getPlaybackUrl, openMedia } from "@/server/recordings";

type Context = { params: Promise<{ id: string; track: string }> };

/**
 * Videos redirect to storage, so watching never streams through the app server.
 * Pictures, and videos being exported (`?direct`), come from our own address,
 * because browsers won't let a page read pixels from anywhere else.
 */
export const GET = route<Context>(async (request, { params }) => {
  const { id, track } = await params;
  const kind = mediaKindSchema.safeParse(track);
  if (!kind.success) throw new HttpError(404, "There's no such file.");

  const video = trackKindSchema.safeParse(track);
  if (video.success && !new URL(request.url).searchParams.has("direct")) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: await getPlaybackUrl(id, video.data),
        "Cache-Control": "private, max-age=3600",
      },
    });
  }
  const file = await openMedia(id, kind.data, request.headers.get("range"));
  // Every new picture gets a new address, so an old one never goes stale.
  file.headers.set("Cache-Control", "private, max-age=31536000, immutable");
  file.headers.set("X-Content-Type-Options", "nosniff");
  return file;
});

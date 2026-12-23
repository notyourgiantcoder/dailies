import { trackKindSchema } from "@/lib/recording";
import { HttpError, route } from "@/server/http";
import { getPlaybackUrl } from "@/server/recordings";

type Context = { params: Promise<{ id: string; track: string }> };

/** Redirects to storage, so video never streams through the app server. */
export const GET = route<Context>(async (_request, { params }) => {
  const { id, track } = await params;
  const kind = trackKindSchema.safeParse(track);
  if (!kind.success) throw new HttpError(404, "There's no such video track.");
  return new Response(null, {
    status: 302,
    headers: {
      Location: await getPlaybackUrl(id, kind.data),
      "Cache-Control": "private, max-age=3600",
    },
  });
});

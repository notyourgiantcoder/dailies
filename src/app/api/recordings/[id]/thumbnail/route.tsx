import { ImageResponse } from "next/og";
import type { IdContext } from "@/server/http";
import { getRecording, openMedia } from "@/server/recordings";

const WIDTH = 1200;
const HEIGHT = 675;

/**
 * The video's link preview as a plain picture, for emails, which can't play video or layer a
 * button over a picture. `?play` draws the play button into it.
 */
export async function GET(request: Request, { params }: IdContext) {
  const { id } = await params;
  const found = await getRecording(id).catch(() => null);
  if (!found) return new Response("There's no such video.", { status: 404 });
  const { recording } = found;
  const withPlay = new URL(request.url).searchParams.has("play");

  let poster: string | null = null;
  if (recording.posterVersion) {
    const file = await openMedia(id, "poster", null).catch(() => null);
    if (file?.ok) {
      const type = file.headers.get("content-type") ?? "image/jpeg";
      poster = `data:${type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
    }
  }

  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        background: "linear-gradient(135deg, #a9e43f, #4f9a0a 55%, #1a1c22)",
      }}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          width={WIDTH}
          height={HEIGHT}
          alt=""
          style={{ position: "absolute", inset: 0, objectFit: "cover" }}
        />
      ) : (
        <div
          style={{
            position: "absolute",
            left: 64,
            bottom: 56,
            right: 64,
            color: "white",
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.1,
          }}
        >
          {recording.title}
        </div>
      )}
      {withPlay && (
        <div
          style={{
            width: 148,
            height: 148,
            borderRadius: 999,
            background: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 18px 50px rgba(17, 13, 28, 0.35)",
          }}
        >
          <svg width="58" height="66" viewBox="0 0 58 66" style={{ marginLeft: 10 }}>
            <path
              d="M54 28.5a5 5 0 0 1 0 9L8 64A5 5 0 0 1 0 59.5v-53A5 5 0 0 1 8 2z"
              fill="#4f9a0a"
            />
          </svg>
        </div>
      )}
    </div>,
    { width: WIDTH, height: HEIGHT },
  );
  // A new edit makes a new poster, and the email links ask with its version.
  image.headers.set(
    "Cache-Control",
    recording.isPrivate ? "private, no-store" : "public, max-age=3600",
  );
  return image;
}

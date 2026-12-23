import "server-only";
import { accessToken } from "../google";
import { HttpError } from "../http";
import type { VideoStorage } from "./types";

export type DriveSettings = { refreshToken: string; folderId: string };

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_TYPE = "application/vnd.google-apps.folder";

const EXTENSIONS: Record<string, string> = {
  "video/webm": "webm",
  "video/mp4": "mp4",
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
/** "abc123/screen" becomes "Blimp abc123 screen.webm", which reads fine in someone's Drive. */
const fileName = (key: string, type: string) =>
  `Blimp ${key.replace("/", " ")}.${EXTENSIONS[type.split(";")[0]] ?? "bin"}`;

async function call(token: string, url: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  });
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(409, "Blimp can't reach your Google Drive. Connect it again in Settings.");
  }
  if (!response.ok && response.status !== 404 && response.status !== 206) {
    throw new Error(`Google Drive said ${response.status}: ${await response.text()}`);
  }
  return response;
}

/** Makes the "Blimp" folder that every video goes into. */
export async function createFolder(token: string) {
  const response = await call(token, `${API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Blimp", mimeType: FOLDER_TYPE }),
  });
  return ((await response.json()) as { id: string }).id;
}

/**
 * Files carry their Blimp key as a private property, so they're found by that, not by name.
 * Watching goes through `stream`, because the files stay private in their owner's Drive.
 */
export function createDriveStorage(
  { refreshToken, folderId }: DriveSettings,
  { siteOrigin, streamUrl }: { siteOrigin: string; streamUrl: (key: string) => string },
): VideoStorage & { stream(key: string, range: string | null): Promise<Response> } {
  const token = () => accessToken(refreshToken);
  const ids = new Map<string, string>();

  async function findId(key: string) {
    const known = ids.get(key);
    if (known) return known;
    const query = `appProperties has { key='blimpKey' and value='${key}' } and trashed=false`;
    const response = await call(
      await token(),
      `${API}/files?q=${encodeURIComponent(query)}&fields=files(id)&pageSize=1&spaces=drive`,
    );
    const id = ((await response.json()) as { files?: { id: string }[] }).files?.[0]?.id ?? null;
    if (id) ids.set(key, id);
    return id;
  }

  const metadata = (key: string, type: string) => ({
    name: fileName(key, type),
    mimeType: type.split(";")[0],
    parents: [folderId],
    appProperties: { blimpKey: key },
  });

  return {
    hasRoom: async () => true,

    async startUpload(key, type) {
      const response = await call(await token(), `${UPLOAD}/files?uploadType=resumable&fields=id`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": type,
          // The app sends the parts itself, and Google only allows that from this origin.
          Origin: siteOrigin,
        },
        body: JSON.stringify(metadata(key, type)),
      });
      const session = response.headers.get("location");
      if (!session) throw new Error("Google Drive didn't start the upload.");
      return session;
    },

    signPart: async (_key, session) => ({ kind: "drive", url: session }),

    async finishUpload(key, session, parts) {
      if (parts.length === 0) {
        await fetch(session, { method: "DELETE" }).catch(() => undefined);
        return false;
      }
      const id = parts.findLast((part) => part.etag)?.etag;
      if (id) ids.set(key, id);
      if (!(await findId(key))) throw new HttpError(502, "The video didn't reach Google Drive.");
      return true;
    },

    playbackUrl: async (key) => streamUrl(key),

    async saveImage(key, image, type) {
      const existing = await findId(key);
      if (existing) {
        await call(await token(), `${UPLOAD}/files/${existing}?uploadType=media`, {
          method: "PATCH",
          headers: { "Content-Type": type },
          body: image,
        });
        return;
      }
      const boundary = `blimp${crypto.randomUUID()}`;
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
        JSON.stringify(metadata(key, type)),
        `\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`,
        image,
        `\r\n--${boundary}--`,
      ]);
      const response = await call(await token(), `${UPLOAD}/files?uploadType=multipart&fields=id`, {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body,
      });
      ids.set(key, ((await response.json()) as { id: string }).id);
    },

    async open(key) {
      const id = await findId(key);
      if (!id) return null;
      const response = await call(await token(), `${API}/files/${id}?alt=media`);
      return response.ok ? response : null;
    },

    /** Passes the player's byte range on, so seeking works without fetching the whole file. */
    async stream(key, range) {
      const id = await findId(key);
      if (!id) throw new HttpError(404, "That file isn't in Google Drive any more.");
      const upstream = await call(await token(), `${API}/files/${id}?alt=media`, {
        headers: range ? { Range: range } : {},
      });
      if (upstream.status === 404)
        throw new HttpError(404, "That file isn't in Google Drive any more.");
      const headers = new Headers({
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      });
      for (const name of ["content-type", "content-length", "content-range"]) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(upstream.body, { status: upstream.status, headers });
    },

    /** To Drive's bin rather than gone, so a mistake can still be undone there for 30 days. */
    async remove(key) {
      const id = await findId(key);
      if (!id) return;
      await call(await token(), `${API}/files/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trashed: true }),
      });
      ids.delete(key);
    },
  };
}

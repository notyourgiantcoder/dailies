import "server-only";
import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";
import type { VideoStorage } from "./types";

/** What someone pastes to connect a bucket. Works with AWS, R2, B2, Wasabi and MinIO. */
export type S3Settings = {
  /** Such as https://<account>.r2.cloudflarestorage.com. Empty means AWS for `region`. */
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

const FOLDER = "blimp/";
const HOUR_SECONDS = 60 * 60;

const escapeXml = (text: string) => text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const xmlValue = (xml: string, tag: string) =>
  new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1] ?? null;

export const endpointOf = ({ endpoint, region }: Pick<S3Settings, "endpoint" | "region">) =>
  (endpoint.trim() || `https://s3.${region}.amazonaws.com`).replace(/\/+$/, "");

/** Path-style addresses, which every S3-compatible service accepts. */
export function createS3Storage(settings: S3Settings): VideoStorage & {
  check(siteOrigin: string): Promise<{ cors: boolean }>;
} {
  const client = new AwsClient({
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
    service: "s3",
    region: settings.region || "auto",
  });
  const bucketUrl = `${endpointOf(settings)}/${encodeURIComponent(settings.bucket)}`;
  const objectUrl = (key: string, query = "") =>
    `${bucketUrl}/${FOLDER}${key.split("/").map(encodeURIComponent).join("/")}${query}`;

  /**
   * Signs a request, then sends the original body with a plain fetch. Sending the signed Request
   * itself can lose the body's length on the way (Next.js rewraps it), and Backblaze B2 then
   * refuses it with 411. Busy or failing answers are tried again a couple of times.
   */
  async function call(url: string, init: RequestInit = {}) {
    for (let attempt = 1; ; attempt++) {
      const signed = await client.sign(url, init);
      const response = await fetch(signed.url, {
        method: signed.method,
        headers: signed.headers,
        body: init.body,
      });
      const isBusy = response.status >= 500 || response.status === 429;
      if (!isBusy || attempt === 3) return response;
      await response.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
    }
  }

  async function send(url: string, init: RequestInit = {}) {
    const response = await call(url, init);
    if (!response.ok && response.status !== 404) {
      const detail = xmlValue(await response.text(), "Message") ?? response.statusText;
      throw new Error(`Storage said ${response.status}: ${detail}`);
    }
    return response;
  }

  /** A link anyone can use for a while, without our keys. */
  async function presign(url: string, method: string, expiresSeconds: number) {
    const signed = await client.sign(
      `${url}${url.includes("?") ? "&" : "?"}X-Amz-Expires=${expiresSeconds}`,
      { method, aws: { signQuery: true } },
    );
    return signed.url;
  }

  return {
    hasRoom: async () => true,

    async startUpload(key, contentType) {
      const response = await send(objectUrl(key, "?uploads"), {
        method: "POST",
        headers: { "Content-Type": contentType },
      });
      const uploadId = xmlValue(await response.text(), "UploadId");
      if (!uploadId) throw new Error("Storage didn't start the upload.");
      return uploadId;
    },

    signPart: async (key, uploadId, partNumber) => ({
      kind: "url",
      url: await presign(
        objectUrl(key, `?partNumber=${partNumber}&uploadId=${encodeURIComponent(uploadId)}`),
        "PUT",
        HOUR_SECONDS,
      ),
    }),

    async finishUpload(key, uploadId, parts) {
      const query = `?uploadId=${encodeURIComponent(uploadId)}`;
      if (parts.length === 0) {
        await send(objectUrl(key, query), { method: "DELETE" });
        return false;
      }
      const list = [...parts]
        .sort((a, b) => a.partNumber - b.partNumber)
        .map(
          ({ partNumber, etag }) =>
            `<Part><PartNumber>${partNumber}</PartNumber><ETag>${escapeXml(etag)}</ETag></Part>`,
        )
        .join("");
      const response = await send(objectUrl(key, query), {
        method: "POST",
        headers: { "Content-Type": "application/xml" },
        body: `<CompleteMultipartUpload>${list}</CompleteMultipartUpload>`,
      });
      // S3 can answer 200 and still report an error in the body.
      const body = await response.text();
      if (body.includes("<Error>")) throw new Error(xmlValue(body, "Message") ?? "Upload failed.");
      return true;
    },

    playbackUrl: (key) => presign(objectUrl(key), "GET", 6 * HOUR_SECONDS),

    async saveImage(key, image, contentType) {
      await send(objectUrl(key), {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: image,
      });
    },

    async open(key, range) {
      const response = await send(objectUrl(key), range ? { headers: { Range: range } } : {});
      if (!response.ok) return null;
      const headers = new Headers({ "Accept-Ranges": "bytes" });
      for (const name of ["content-type", "content-length", "content-range"]) {
        const value = response.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(response.body, { status: response.status, headers });
    },

    async remove(key) {
      await send(objectUrl(key), { method: "DELETE" });
    },

    /**
     * Writes, reads and deletes a small file, so a typo shows up now rather than mid-recording.
     * Then lets the site upload and play from the bucket. Some keys aren't allowed to change
     * that, which is fine if it was set up by hand.
     */
    async check(siteOrigin) {
      const probe = objectUrl(`check-${crypto.randomUUID()}.txt`);
      await send(probe, { method: "PUT", body: "Blimp can write here." });
      const read = await send(probe);
      if (!read.ok) throw new Error("Blimp could write to the bucket but not read it back.");
      await send(probe, { method: "DELETE" });

      const rules =
        `<CORSConfiguration><CORSRule>` +
        `<AllowedOrigin>${escapeXml(siteOrigin)}</AllowedOrigin>` +
        `<AllowedMethod>GET</AllowedMethod><AllowedMethod>PUT</AllowedMethod>` +
        `<AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader>` +
        `<ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>3600</MaxAgeSeconds>` +
        `</CORSRule></CORSConfiguration>`;
      const body = new TextEncoder().encode(rules);
      const cors = await call(`${bucketUrl}?cors`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/xml",
          // S3 insists on a checksum for this call.
          "Content-MD5": createHash("md5").update(body).digest("base64"),
        },
        body,
      })
        .then((response) => response.ok)
        .catch(() => false);
      return { cors };
    },
  };
}

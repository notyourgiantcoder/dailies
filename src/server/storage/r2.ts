import "server-only";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  paginateListParts,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { VideoStorage } from "./types";

const UPLOAD_URL_SECONDS = 15 * 60;
const PLAYBACK_URL_SECONDS = 6 * 60 * 60;

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

export function createR2Storage(config: R2Config): VideoStorage {
  const Bucket = config.bucket;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    // Otherwise the SDK signs an empty checksum that the browser's upload can't match.
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return {
    async startUpload(Key, ContentType) {
      const { UploadId } = await client.send(
        new CreateMultipartUploadCommand({ Bucket, Key, ContentType }),
      );
      if (!UploadId) throw new Error("R2 did not return an upload id");
      return UploadId;
    },

    signPart: (Key, UploadId, PartNumber) =>
      getSignedUrl(client, new UploadPartCommand({ Bucket, Key, UploadId, PartNumber }), {
        expiresIn: UPLOAD_URL_SECONDS,
      }),

    // Asking R2 which parts arrived means we never have to trust the browser's list.
    async finishUpload(Key, UploadId) {
      const Parts: { PartNumber?: number; ETag?: string }[] = [];
      for await (const page of paginateListParts({ client }, { Bucket, Key, UploadId })) {
        for (const { PartNumber, ETag } of page.Parts ?? []) Parts.push({ PartNumber, ETag });
      }
      if (Parts.length === 0) return false;
      await client.send(
        new CompleteMultipartUploadCommand({ Bucket, Key, UploadId, MultipartUpload: { Parts } }),
      );
      return true;
    },

    playbackUrl: (Key) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket, Key }), {
        expiresIn: PLAYBACK_URL_SECONDS,
      }),

    async remove(Key, UploadId) {
      // Fails when the upload already finished, which is the usual case.
      await client
        .send(new AbortMultipartUploadCommand({ Bucket, Key, UploadId }))
        .catch(() => undefined);
      await client.send(new DeleteObjectCommand({ Bucket, Key }));
    },
  };
}

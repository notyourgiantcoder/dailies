import { z } from "zod";
import { BACKDROP_IDS, DEFAULT_BACKDROP } from "./backdrops";
import { type Edit, editSchema, MAX_DURATION_MS } from "./edit";

/** Shared vocabulary for the browser and the server. */

export { MAX_DURATION_MS };

/** Files recorded live and uploaded in parts. */
export const TRACK_KINDS = ["screen", "camera"] as const;
export const trackKindSchema = z.enum(TRACK_KINDS);
export type TrackKind = z.infer<typeof trackKindSchema>;

/**
 * Pictures sent in one go: the owner's own background, a finished screenshot
 * with its marks and blurs flattened in, and the preview chat apps show.
 */
export const IMAGE_KINDS = ["background", "final", "poster"] as const;
export const imageKindSchema = z.enum(IMAGE_KINDS);
export type ImageKind = z.infer<typeof imageKindSchema>;

export type MediaKind = TrackKind | ImageKind;
export const mediaKindSchema = z.enum([...TRACK_KINDS, ...IMAGE_KINDS]);

/** Every part except the last must be exactly this big (a multipart upload rule). */
export const PART_SIZE = 5 * 1024 * 1024;
export const MAX_PARTS = 100;
/** Vercel refuses request bodies over 4.5 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

const milliseconds = z.number().min(0).max(MAX_DURATION_MS);

export type Track = { mimeType: string };

/** What the browser is allowed to know about a recording. */
export type Recording = {
  id: string;
  kind: "video" | "screenshot";
  title: string;
  status: "recording" | "ready";
  durationMs: number;
  /** How long after the screen the camera began. */
  cameraOffsetMs: number;
  tracks: Partial<Record<TrackKind, Track>>;
  edit: Edit;
  /** Changes each time a screenshot is shared. Missing until the first time. */
  sharedVersion?: string;
  /** Missing while there is no link preview that matches the latest edit. */
  posterVersion?: string;
  createdAt: string;
};

/** Where the browser should send one part. */
export type UploadTarget =
  | { kind: "url"; url: string }
  | { kind: "vercel-blob"; pathname: string; key: string; uploadId: string; token: string };

export type Comment = {
  id: string;
  author: string;
  body: string;
  /** Position in the untrimmed video, so trimming never moves a comment. */
  atMs: number;
  createdAt: string;
};

const mimeType = z
  .string()
  .max(100)
  .regex(/^video\/(mp4|webm)\b/);

export const createRecordingSchema = z.object({
  tracks: z
    .object({ screen: mimeType.optional(), camera: mimeType.optional() })
    .refine((tracks) => tracks.screen || tracks.camera, "Nothing to record"),
  backdrop: z.enum(BACKDROP_IDS).default(DEFAULT_BACKDROP),
});

export const signPartSchema = z.object({
  track: trackKindSchema,
  partNumber: z.number().int().min(1).max(MAX_PARTS),
});

const uploadedPartSchema = z.object({
  partNumber: signPartSchema.shape.partNumber,
  /** Storage's receipt for the part. */
  etag: z.string().max(200),
});
export type UploadedPart = z.infer<typeof uploadedPartSchema>;

const uploadedParts = z.array(uploadedPartSchema).max(MAX_PARTS).optional();
const uploadedPartsSchema = z.object({ screen: uploadedParts, camera: uploadedParts });
export type UploadedParts = z.infer<typeof uploadedPartsSchema>;

export const completeSchema = z.object({
  parts: uploadedPartsSchema,
  durationMs: milliseconds,
  cameraOffsetMs: z.number().min(-10_000).max(10_000),
});

export const updateRecordingSchema = z
  .object({ title: z.string().trim().min(1).max(120), edit: editSchema })
  .partial();

export const createCommentSchema = z.object({
  author: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1).max(1000),
  atMs: milliseconds,
});

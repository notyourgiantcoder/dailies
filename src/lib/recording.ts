import { z } from "zod";
import { BACKDROP_IDS, DEFAULT_BACKDROP } from "./backdrops";

/** Shared vocabulary for the browser and the server. */

export const TRACK_KINDS = ["screen", "camera"] as const;
export const trackKindSchema = z.enum(TRACK_KINDS);
export type TrackKind = z.infer<typeof trackKindSchema>;

/** Every part except the last must be exactly this big (a multipart upload rule). */
export const PART_SIZE = 5 * 1024 * 1024;
export const MAX_PARTS = 100;
export const MAX_DURATION_MS = 10 * 60 * 1000;

const unit = z.number().min(0).max(1);
const milliseconds = z.number().min(0).max(MAX_DURATION_MS);

export const zoomSchema = z
  .object({
    id: z.string().min(1).max(32),
    startMs: milliseconds,
    endMs: milliseconds,
    /** The point to zoom towards, as a fraction of the video's width and height. */
    x: unit,
    y: unit,
    scale: z.number().min(1.1).max(4),
  })
  .refine((zoom) => zoom.endMs > zoom.startMs, "A zoom must end after it starts");
export type Zoom = z.infer<typeof zoomSchema>;

/**
 * Everything Studio can change. The video files are never touched: the player
 * reads this and applies it live, which is why edits need no export.
 */
export const editSchema = z.object({
  backdrop: z.enum(BACKDROP_IDS),
  layout: z.enum(["both", "split", "screen", "camera"]),
  frame: z.object({
    /** Space around the video, as a fraction of the stage. */
    padding: z.number().min(0).max(0.15),
    /** Corner radius, as a fraction of the stage width. */
    radius: z.number().min(0).max(0.04),
    shadow: unit,
  }),
  camera: z.object({
    /** Centre of the camera, as a fraction of the stage. */
    x: unit,
    y: unit,
    /** Width as a fraction of the stage width. */
    size: z.number().min(0.08).max(0.45),
    shape: z.enum(["circle", "rounded", "wide"]),
  }),
  trim: z.object({ startMs: milliseconds, endMs: milliseconds.nullable() }),
  zooms: z.array(zoomSchema).max(50),
});
export type Edit = z.infer<typeof editSchema>;
export type Layout = Edit["layout"];

export const DEFAULT_EDIT: Edit = {
  backdrop: DEFAULT_BACKDROP,
  layout: "both",
  frame: { padding: 0.05, radius: 0.012, shadow: 0.5 },
  camera: { x: 0.87, y: 0.79, size: 0.18, shape: "circle" },
  trim: { startMs: 0, endMs: null },
  zooms: [],
};

export type Track = { mimeType: string };

/** What the browser is allowed to know about a recording. */
export type Recording = {
  id: string;
  title: string;
  status: "recording" | "ready";
  durationMs: number;
  /** How long after the screen the camera began. */
  cameraOffsetMs: number;
  tracks: Partial<Record<TrackKind, Track>>;
  edit: Edit;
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

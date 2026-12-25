import { z } from "zod";
import { BACKDROP_IDS, DEFAULT_BACKDROP } from "./backdrops";
import { type Edit, editSchema, effectsSchema, MAX_DURATION_MS } from "./edit";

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

/** A stretch of speech, timed against the original video. */
export type TranscriptLine = { startMs: number; endMs: number; text: string };

/**
 * What AI made of the recording: a summary, chapters and a transcript. Times are in the
 * original video, like comments, so trimming never moves them.
 */
export type AiNotes = {
  status: "working" | "ready" | "failed" | "silent";
  summary?: string;
  chapters?: { atMs: number; title: string }[];
  transcript?: TranscriptLine[];
  /** Each word with its own time, for editing by script and for subtitles. */
  words?: TranscriptLine[];
};

/** A titled part of the video, from where it starts. Times are in the original video. */
export type Chapter = { atMs: number; title: string };

/** What people watching through the link may do. Everything is on until the owner says. */
export type ViewerSettings = {
  /** Read and write comments. */
  comments: boolean;
  /** React with emoji. */
  reactions: boolean;
  /** See the AI summary and transcript. */
  notes: boolean;
};
export const VIEWER_DEFAULTS: ViewerSettings = { comments: true, reactions: true, notes: true };
export const viewerSettingsOf = (recording: { viewer?: Partial<ViewerSettings> }) => ({
  ...VIEWER_DEFAULTS,
  ...recording.viewer,
});

/** Chapters the owner wrote win over AI's. */
export const chaptersOf = (recording: { chapters?: Chapter[]; ai?: AiNotes }) =>
  recording.chapters ?? recording.ai?.chapters ?? [];

export const MAX_TAGS = 10;

/** Speech is sent as small audio-only files, well under Vercel's 4.5 MB request limit. */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
export const AUDIO_TYPES = ["audio/webm", "audio/mp4", "audio/ogg"];

/** What the browser is allowed to know about a recording. */
/**
 * Where the pointer was while recording, from the desktop app: [ms into the video, x, y], with
 * x and y from 0 to 1 across what was recorded. Studio's zooms follow it.
 */
export const cursorSchema = z
  .array(
    z.tuple([
      z.number().int().min(0).max(MAX_DURATION_MS),
      z.number().min(-1).max(2),
      z.number().min(-1).max(2),
    ]),
  )
  .max(12_000);
export type CursorTrack = z.infer<typeof cursorSchema>;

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
  /** Missing when AI never looked at it. */
  ai?: AiNotes;
  /** Missing unless it was recorded in the desktop app, of a display or an area. */
  cursor?: CursorTrack;
  /** Goes up by one with each saved edit, so editors working together can tell what's new. */
  editVersion?: number;
  /** Set for a free video in Blimp's own space: when it will be deleted unless it moves. */
  expiresAt?: string;
  /** Missing while there is no link preview that matches the latest edit. */
  posterVersion?: string;
  /** A few words from the owner, shown beside the video. */
  description?: string;
  /** Set once the owner has written or changed the chapters, even to none. */
  chapters?: Chapter[];
  /** The owner's own labels, for finding it in the library. */
  tags?: string[];
  viewer?: Partial<ViewerSettings>;
  /** Only its owner and their team can open it. Otherwise, anyone with the link can. */
  isPrivate?: boolean;
  createdAt: string;
};

/** Where the browser should send one part. */
export type UploadTarget =
  | { kind: "url"; url: string }
  /** A Google Drive upload session: parts go to one address, in order, marked by byte. */
  | { kind: "drive"; url: string }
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
  /** Both apply from the first moment, so a link is never briefly open, or the room shown. */
  isPrivate: z.boolean().default(false),
  effects: effectsSchema.optional(),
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
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    chapters: z
      .array(z.object({ atMs: milliseconds, title: z.string().trim().min(1).max(80) }))
      .max(50)
      .transform((chapters) => chapters.toSorted((a, b) => a.atMs - b.atMs)),
    tags: z
      .array(z.string().trim().min(1).max(24))
      .max(MAX_TAGS)
      .transform((tags) => [...new Set(tags)]),
    viewer: z
      .object({ comments: z.boolean(), reactions: z.boolean(), notes: z.boolean() })
      .partial(),
    isPrivate: z.boolean(),
    edit: editSchema,
    cursor: cursorSchema,
  })
  .partial();

export const createCommentSchema = z.object({
  author: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1).max(1000),
  atMs: milliseconds,
});

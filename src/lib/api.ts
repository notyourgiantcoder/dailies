import type { BackdropId } from "./backdrops";
import type { Edit } from "./edit";
import type {
  AiNotes,
  Comment,
  ImageKind,
  MediaKind,
  Recording,
  TrackKind,
  UploadedParts,
  UploadTarget,
} from "./recording";

/** Typed calls from the browser to our own API. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function send(method: string, path: string, body?: unknown) {
  const isImage = body instanceof Blob;
  const response = await fetch(`/api${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": isImage ? body.type : "application/json" },
    body: body === undefined || isImage ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new ApiError(response.status, failure?.error ?? "Something went wrong. Try again.");
  }
  return response;
}

export const api = {
  createRecording: async (input: {
    tracks: Partial<Record<TrackKind, string>>;
    backdrop: BackdropId;
  }): Promise<Recording> => (await send("POST", "/recordings", input)).json(),

  /** Sends a screenshot from the desktop app. The editor opens on what comes back. */
  createScreenshot: async (image: Blob): Promise<Recording> =>
    (await send("POST", "/screenshots", image)).json(),

  getRecording: async (id: string): Promise<Recording> =>
    (await send("GET", `/recordings/${id}`)).json(),

  signPart: async (id: string, track: TrackKind, partNumber: number): Promise<UploadTarget> =>
    (await send("POST", `/recordings/${id}/parts`, { track, partNumber })).json(),

  completeRecording: async (
    id: string,
    input: { durationMs: number; cameraOffsetMs: number; parts: UploadedParts },
  ): Promise<Recording> => (await send("POST", `/recordings/${id}/complete`, input)).json(),

  updateRecording: (id: string, changes: { title?: string; edit?: Edit }) =>
    send("PATCH", `/recordings/${id}`, changes),

  deleteRecording: (id: string) => send("DELETE", `/recordings/${id}`),

  addComment: async (
    id: string,
    input: { author: string; body: string; atMs: number },
  ): Promise<Comment> => (await send("POST", `/recordings/${id}/comments`, input)).json(),

  /** Sends the speech for AI notes. Without it, tries again with what was sent last time. */
  startNotes: async (id: string, speech?: Blob): Promise<AiNotes> =>
    (await send("POST", `/recordings/${id}/ai`, speech ?? new Blob([]))).json(),

  saveImage: async (id: string, kind: ImageKind, image: Blob): Promise<{ version: string }> =>
    (await send("PUT", `/recordings/${id}/images/${kind}`, image)).json(),
};

export const mediaPath = (id: string, kind: MediaKind) => `/api/recordings/${id}/media/${kind}`;
/** Pictures change address with every version, so browsers can keep them for good. */
export const imagePath = (id: string, kind: MediaKind, version = "original") =>
  `${mediaPath(id, kind)}?direct&v=${version}`;
export const sharePath = (id: string) => `/v/${id}`;

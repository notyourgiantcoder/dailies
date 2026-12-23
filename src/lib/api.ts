import type { BackdropId } from "./backdrops";
import type { Comment, Edit, Recording, TrackKind, UploadedParts, UploadTarget } from "./recording";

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
  const response = await fetch(`/api/recordings${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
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
  }): Promise<Recording> => (await send("POST", "", input)).json(),

  getRecording: async (id: string): Promise<Recording> => (await send("GET", `/${id}`)).json(),

  signPart: async (id: string, track: TrackKind, partNumber: number): Promise<UploadTarget> =>
    (await send("POST", `/${id}/parts`, { track, partNumber })).json(),

  completeRecording: async (
    id: string,
    input: { durationMs: number; cameraOffsetMs: number; parts: UploadedParts },
  ): Promise<Recording> => (await send("POST", `/${id}/complete`, input)).json(),

  updateRecording: (id: string, changes: { title?: string; edit?: Edit }) =>
    send("PATCH", `/${id}`, changes),

  deleteRecording: (id: string) => send("DELETE", `/${id}`),

  addComment: async (
    id: string,
    input: { author: string; body: string; atMs: number },
  ): Promise<Comment> => (await send("POST", `/${id}/comments`, input)).json(),
};

export const mediaPath = (id: string, track: TrackKind) => `/api/recordings/${id}/media/${track}`;
export const sharePath = (id: string) => `/v/${id}`;

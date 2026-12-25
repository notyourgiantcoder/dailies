import type { AskInput, AssistantReply } from "./assistant";
import type { BackdropId } from "./backdrops";
import type { CameraEffects, Edit } from "./edit";
import type { FreshTeam, FreshVideo, Seen } from "./fresh";
import type { Playlist } from "./playlists";
import type {
  AiNotes,
  Chapter,
  Comment,
  CursorTrack,
  ImageKind,
  ViewerSettings,
  MediaKind,
  Recording,
  TrackKind,
  UploadedParts,
  UploadTarget,
} from "./recording";
import type { Notices } from "./notices";
import type { Reaction } from "./reactions";
import type { InviteView, LiveState, TeamSummary, TeamView, VideoAccess } from "./team";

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
    isPrivate?: boolean;
    effects?: CameraEffects;
  }): Promise<Recording> => (await send("POST", "/recordings", input)).json(),

  /** Sends a screenshot from the desktop app. The editor opens on what comes back. */
  createScreenshot: async (image: Blob, isPrivate = false): Promise<Recording> =>
    (await send("POST", `/screenshots${isPrivate ? "?private" : ""}`, image)).json(),

  listRecordings: async (): Promise<Recording[]> => (await send("GET", "/recordings")).json(),

  listNotices: async (): Promise<Notices> => (await send("GET", "/notices")).json(),

  getRecording: async (id: string): Promise<Recording> =>
    (await send("GET", `/recordings/${id}`)).json(),

  signPart: async (id: string, track: TrackKind, partNumber: number): Promise<UploadTarget> =>
    (await send("POST", `/recordings/${id}/parts`, { track, partNumber })).json(),

  completeRecording: async (
    id: string,
    input: { durationMs: number; cameraOffsetMs: number; parts: UploadedParts },
  ): Promise<Recording> => (await send("POST", `/recordings/${id}/complete`, input)).json(),

  /** Comes back with the edit's version, which teammates' editors use to spot changes. */
  updateRecording: async (
    id: string,
    changes: {
      title?: string;
      description?: string;
      chapters?: Chapter[];
      tags?: string[];
      viewer?: Partial<ViewerSettings>;
      isPrivate?: boolean;
      edit?: Edit;
      cursor?: CursorTrack;
    },
  ): Promise<{ editVersion: number }> => (await send("PATCH", `/recordings/${id}`, changes)).json(),

  deleteRecording: (id: string) => send("DELETE", `/recordings/${id}`),

  duplicateRecording: async (id: string): Promise<Recording> =>
    (await send("POST", `/recordings/${id}/duplicate`)).json(),

  /* Playlists and tags */

  listPlaylists: async (): Promise<Playlist[]> => (await send("GET", "/playlists")).json(),

  createPlaylist: async (name: string, recordingId?: string): Promise<Playlist[]> =>
    (await send("POST", "/playlists", { name, recordingId })).json(),

  putInPlaylist: async (
    playlistId: string,
    recordingId: string,
    isIn: boolean,
  ): Promise<Playlist[]> =>
    (await send("PATCH", `/playlists/${playlistId}`, { recordingId, isIn })).json(),

  renamePlaylist: async (playlistId: string, name: string): Promise<Playlist[]> =>
    (await send("PATCH", `/playlists/${playlistId}`, { name })).json(),

  deletePlaylist: async (playlistId: string): Promise<Playlist[]> =>
    (await send("DELETE", `/playlists/${playlistId}`)).json(),

  listTags: async (): Promise<string[]> => (await send("GET", "/tags")).json(),

  addComment: async (
    id: string,
    input: { author: string; body: string; atMs: number },
  ): Promise<Comment> => (await send("POST", `/recordings/${id}/comments`, input)).json(),

  /** Sends the speech for AI notes. Without it, tries again with what was sent last time. */
  startNotes: async (id: string, speech?: Blob): Promise<AiNotes> =>
    (await send("POST", `/recordings/${id}/ai`, speech ?? new Blob([]))).json(),

  /** One message to the AI in Studio. The editor carries out the actions that come back. */
  ask: async (id: string, input: AskInput): Promise<AssistantReply> =>
    (await send("POST", `/recordings/${id}/assistant`, input)).json(),

  saveImage: async (id: string, kind: ImageKind, image: Blob): Promise<{ version: string }> =>
    (await send("PUT", `/recordings/${id}/images/${kind}`, image)).json(),

  react: (id: string, reaction: Reaction) => send("POST", `/recordings/${id}/reactions`, reaction),

  /** What's new on a video since the page last asked. */
  freshVideo: async (id: string, { comments, reactions, people }: Seen): Promise<FreshVideo> =>
    (
      await send(
        "GET",
        `/recordings/${id}/fresh?comments=${comments}&reactions=${reactions}&people=${people}`,
      )
    ).json(),

  /* Teams */

  getAccess: async (id: string): Promise<VideoAccess> =>
    (await send("GET", `/recordings/${id}/access`)).json(),

  inviteToVideo: async (id: string, email: string): Promise<VideoAccess> =>
    (await send("POST", `/recordings/${id}/access`, { email })).json(),

  cancelVideoInvite: async (id: string, email: string): Promise<VideoAccess> =>
    (await send("DELETE", `/recordings/${id}/access`, { email })).json(),

  checkIn: async (id: string, since: number): Promise<LiveState> =>
    (await send("POST", `/recordings/${id}/live`, { since })).json(),

  /** Leaving the editor. Sent as the page closes, so it can't wait for an answer. */
  checkOut: (id: string) =>
    navigator.sendBeacon(
      `/api/recordings/${id}/live`,
      new Blob([JSON.stringify({ leave: true })], { type: "application/json" }),
    ),

  shareWithTeam: (id: string, teamId: string | null) =>
    send("PUT", `/recordings/${id}/team`, { teamId }),

  listTeams: async (): Promise<TeamSummary[]> => (await send("GET", "/teams")).json(),

  createTeam: async (name: string): Promise<{ id: string }> =>
    (await send("POST", "/teams", { name })).json(),

  getTeam: async (id: string): Promise<TeamView> => (await send("GET", `/teams/${id}`)).json(),

  freshTeam: async (id: string, key: string): Promise<FreshTeam> =>
    (await send("GET", `/teams/${id}/fresh?people=${key}`)).json(),

  listMyInvites: async (): Promise<InviteView[]> => (await send("GET", "/team-invites")).json(),

  renameTeam: (id: string, name: string) => send("PATCH", `/teams/${id}`, { name }),

  deleteTeam: (id: string) => send("DELETE", `/teams/${id}`),

  invite: (id: string, email: string) => send("POST", `/teams/${id}/invites`, { email }),

  cancelInvite: (id: string, email: string) => send("DELETE", `/teams/${id}/invites`, { email }),

  removeMember: (id: string, userId: string) => send("DELETE", `/teams/${id}/members/${userId}`),

  resetJoinCode: async (id: string): Promise<{ joinCode: string }> =>
    (await send("POST", `/teams/${id}/join-code`)).json(),

  answerInvite: (teamId: string, accept: boolean) =>
    send("POST", `/team-invites/${teamId}`, { accept }),

  join: async (code: string): Promise<{ id: string }> =>
    (await send("POST", `/join/${code}`)).json(),
};

export const joinPath = (code: string) => `/join/${code}`;

export const mediaPath = (id: string, kind: MediaKind) => `/api/recordings/${id}/media/${kind}`;
/** Pictures change address with every version, so browsers can keep them for good. */
export const imagePath = (id: string, kind: MediaKind, version = "original") =>
  `${mediaPath(id, kind)}?direct&v=${version}`;
export const sharePath = (id: string) => `/v/${id}`;

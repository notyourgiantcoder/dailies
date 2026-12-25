import type { Comment, Recording, Track, TrackKind } from "@/lib/recording";

/** The full record. Owner and upload ids must never reach the browser. */
export type StoredRecording = Omit<Recording, "tracks"> & {
  ownerId: string;
  /** The owner's storage connection holding the files. Missing means Blimp's own storage. */
  storageId?: string;
  tracks: Partial<Record<TrackKind, Track & { uploadId: string }>>;
  /** The team it's shared with, whose members can edit it too. */
  teamId?: string;
  /** Who saved the latest edit, so teammates see who changed it. */
  editedBy?: string;
  /** A duplicate plays the video files of the recording it was copied from, kept under that id. */
  mediaOf?: string;
};

export type RecordingChanges = Partial<
  Pick<
    StoredRecording,
    | "title"
    | "description"
    | "chapters"
    | "tags"
    | "viewer"
    | "isPrivate"
    | "edit"
    | "status"
    | "durationMs"
    | "cameraOffsetMs"
    | "sharedVersion"
    | "posterVersion"
    | "ai"
    | "cursor"
    | "teamId"
  >
>;

export type StorageKind = "s3" | "drive";

/** Somewhere a person keeps their videos. `secret` is sealed: keys or a Drive token inside. */
export type StorageConnection = {
  id: string;
  kind: StorageKind;
  /** What to call it, such as "my-bucket on Cloudflare R2" or "someone@gmail.com". */
  label: string;
  createdAt: string;
  secret: string;
};

/** What Blimp keeps about a signed-in person. Their name and email live with Clerk. */
export type Account = {
  userId: string;
  /** Old connections stay, so videos saved through them keep playing after a switch. */
  connections: StorageConnection[];
  activeId: string | null;
};

export interface Store {
  insertRecording(recording: StoredRecording): Promise<void>;
  findRecording(id: string): Promise<StoredRecording | null>;
  listRecordings(ownerId: string): Promise<StoredRecording[]>;
  updateRecording(id: string, changes: RecordingChanges): Promise<void>;
  deleteRecording(recording: StoredRecording): Promise<void>;
  /** Moves a recording to another owner, for videos made before accounts. */
  changeOwner(recording: StoredRecording, ownerId: string): Promise<void>;
  insertComment(recordingId: string, comment: Comment): Promise<void>;
  listComments(recordingId: string): Promise<Comment[]>;
  findAccount(userId: string): Promise<Account | null>;
  saveAccount(account: Account): Promise<void>;
  /** Keeps a value for a short while, for handing a sign-in from the browser to the app. */
  putTemporary(key: string, value: unknown, ttlMs: number): Promise<void>;
  /** Returns the value once, then forgets it. */
  takeTemporary<T>(key: string): Promise<T | null>;
  /** Changes a recording from what it is now, safely when several people save at once. */
  changeRecording(
    id: string,
    change: (current: StoredRecording) => StoredRecording,
  ): Promise<StoredRecording | null>;
  /**
   * Small JSON documents by name, such as "teams/abc123": teams, who is in them, and who is
   * editing what right now.
   */
  readDoc<T>(name: string): Promise<T | null>;
  /** Changes one safely when several people change it at once. Returning null deletes it. */
  changeDoc<T>(name: string, change: (current: T | null) => T | null): Promise<T | null>;
}

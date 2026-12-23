import type { Comment, Recording, Track, TrackKind } from "@/lib/recording";

/** The full record. Owner and upload ids must never reach the browser. */
export type StoredRecording = Omit<Recording, "tracks"> & {
  ownerId: string;
  tracks: Partial<Record<TrackKind, Track & { uploadId: string }>>;
};

export type RecordingChanges = Partial<
  Pick<
    StoredRecording,
    | "title"
    | "edit"
    | "status"
    | "durationMs"
    | "cameraOffsetMs"
    | "sharedVersion"
    | "posterVersion"
  >
>;

export interface Store {
  insertRecording(recording: StoredRecording): Promise<void>;
  findRecording(id: string): Promise<StoredRecording | null>;
  listRecordings(ownerId: string): Promise<StoredRecording[]>;
  updateRecording(id: string, changes: RecordingChanges): Promise<void>;
  deleteRecording(recording: StoredRecording): Promise<void>;
  insertComment(recordingId: string, comment: Comment): Promise<void>;
  listComments(recordingId: string): Promise<Comment[]>;
}

import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Comment } from "@/lib/recording";
import type { RecordingChanges, Store, StoredRecording } from "./types";

type RecordingRow = {
  id: string;
  owner_id: string;
  title: string;
  status: StoredRecording["status"];
  duration_ms: number;
  camera_offset_ms: number;
  tracks: StoredRecording["tracks"];
  edit: StoredRecording["edit"];
  created_at: string;
};

type CommentRow = {
  id: string;
  author: string;
  body: string;
  at_ms: number;
  created_at: string;
};

const toRecording = (row: RecordingRow): StoredRecording => ({
  id: row.id,
  ownerId: row.owner_id,
  title: row.title,
  status: row.status,
  durationMs: row.duration_ms,
  cameraOffsetMs: row.camera_offset_ms,
  tracks: row.tracks,
  edit: row.edit,
  createdAt: row.created_at,
});

const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  author: row.author,
  body: row.body,
  atMs: row.at_ms,
  createdAt: row.created_at,
});

const toRowChanges = (changes: RecordingChanges) => ({
  title: changes.title,
  edit: changes.edit,
  status: changes.status,
  duration_ms: changes.durationMs === undefined ? undefined : Math.round(changes.durationMs),
  camera_offset_ms:
    changes.cameraOffsetMs === undefined ? undefined : Math.round(changes.cameraOffsetMs),
});

export function createSupabaseStore(config: { url: string; secretKey: string }): Store {
  const db = createClient(config.url, config.secretKey, { auth: { persistSession: false } });

  return {
    async insertRecording(recording) {
      await db
        .from("recordings")
        .insert({
          id: recording.id,
          owner_id: recording.ownerId,
          title: recording.title,
          status: recording.status,
          duration_ms: Math.round(recording.durationMs),
          camera_offset_ms: Math.round(recording.cameraOffsetMs),
          tracks: recording.tracks,
          edit: recording.edit,
          created_at: recording.createdAt,
        })
        .throwOnError();
    },

    async findRecording(id) {
      const { data } = await db
        .from("recordings")
        .select()
        .eq("id", id)
        .maybeSingle<RecordingRow>()
        .throwOnError();
      return data ? toRecording(data) : null;
    },

    async listRecordings(ownerId) {
      const { data } = await db
        .from("recordings")
        .select()
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false })
        .limit(200)
        .overrideTypes<RecordingRow[], { merge: false }>()
        .throwOnError();
      return (data ?? []).map(toRecording);
    },

    async updateRecording(id, changes) {
      await db.from("recordings").update(toRowChanges(changes)).eq("id", id).throwOnError();
    },

    async deleteRecording(id) {
      await db.from("recordings").delete().eq("id", id).throwOnError();
    },

    async insertComment(recordingId, comment) {
      await db
        .from("comments")
        .insert({
          id: comment.id,
          recording_id: recordingId,
          author: comment.author,
          body: comment.body,
          at_ms: Math.round(comment.atMs),
          created_at: comment.createdAt,
        })
        .throwOnError();
    },

    async listComments(recordingId) {
      const { data } = await db
        .from("comments")
        .select("id, author, body, at_ms, created_at")
        .eq("recording_id", recordingId)
        .order("at_ms")
        .limit(500)
        .overrideTypes<CommentRow[], { merge: false }>()
        .throwOnError();
      return (data ?? []).map(toComment);
    },
  };
}

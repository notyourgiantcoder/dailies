import type { UploadedPart, UploadTarget } from "@/lib/recording";

/** Holds the video files. Browsers send parts straight to it, never through our API. */
export interface VideoStorage {
  /** False when there isn't space for one more recording. */
  hasRoom(): Promise<boolean>;
  startUpload(key: string, mimeType: string): Promise<string>;
  signPart(key: string, uploadId: string, partNumber: number): Promise<UploadTarget>;
  /** Joins the parts. Returns false when nothing was uploaded. */
  finishUpload(key: string, uploadId: string, parts: UploadedPart[]): Promise<boolean>;
  playbackUrl(key: string): Promise<string>;
  remove(key: string): Promise<void>;
}

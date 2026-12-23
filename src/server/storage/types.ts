import type { UploadedPart, UploadTarget } from "@/lib/recording";

/** Holds videos and pictures. Browsers send video parts straight to it, never through our API. */
export interface VideoStorage {
  /** False when there isn't space for one more recording. */
  hasRoom(): Promise<boolean>;
  startUpload(key: string, mimeType: string): Promise<string>;
  signPart(key: string, uploadId: string, partNumber: number): Promise<UploadTarget>;
  /** Joins the parts. Returns false when nothing was uploaded. */
  finishUpload(key: string, uploadId: string, parts: UploadedPart[]): Promise<boolean>;
  playbackUrl(key: string): Promise<string>;
  /** Pictures are small enough to pass through us in one piece. */
  saveImage(key: string, image: ArrayBuffer, mimeType: string): Promise<void>;
  /** The file from our own address, for exports and pictures. `range` asks for part of it. */
  open(key: string, range: string | null): Promise<Response | null>;
  remove(key: string): Promise<void>;
}

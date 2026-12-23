/** Holds the video files. Browsers send parts straight to it, never through our API. */
export interface VideoStorage {
  startUpload(key: string, mimeType: string): Promise<string>;
  signPart(key: string, uploadId: string, partNumber: number): Promise<string>;
  /** Joins the parts. Returns false when nothing was uploaded. */
  finishUpload(key: string, uploadId: string): Promise<boolean>;
  playbackUrl(key: string): Promise<string>;
  remove(key: string, uploadId: string): Promise<void>;
}

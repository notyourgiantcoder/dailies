import { sharePath } from "@/lib/api";

export const shareUrl = (recordingId: string) =>
  new URL(sharePath(recordingId), location.origin).href;

/** The recording whose link was copied when it stopped, so the next page can say so. */
let copiedOnStop: string | null = null;

/** False when the browser won't allow it, such as when another window has focus. */
export async function copyLinkOnStop(recordingId: string) {
  try {
    await navigator.clipboard.writeText(shareUrl(recordingId));
    copiedOnStop = recordingId;
    return true;
  } catch {
    return false;
  }
}

export const wasCopiedOnStop = (recordingId: string) => copiedOnStop === recordingId;
export const forgetCopiedOnStop = () => void (copiedOnStop = null);

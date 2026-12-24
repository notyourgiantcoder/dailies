import type { Picture } from "./background";

/** A hidden video that hands over the picture at any moment. Ask for one at a time. */
export function openFrames(from: string | Blob) {
  const src = typeof from === "string" ? from : URL.createObjectURL(from);
  const video = document.createElement("video");
  Object.assign(video, { src, muted: true, playsInline: true, preload: "auto" });
  const closed = new AbortController();
  const when = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const { signal } = closed;
      video.addEventListener(event, () => resolve(), { once: true, signal });
      video.addEventListener("error", () => reject(video.error), { once: true, signal });
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  const isLoaded = when("loadedmetadata");
  // Closing early is normal, so it shouldn't be reported as a mistake.
  isLoaded.catch(() => undefined);

  return {
    async at(ms: number): Promise<Picture> {
      await isLoaded;
      const isThere = when("seeked");
      video.currentTime = Math.max(0, ms / 1000);
      await isThere;
      return { image: video, width: video.videoWidth, height: video.videoHeight };
    },
    close() {
      closed.abort();
      video.removeAttribute("src");
      video.load();
      if (from instanceof Blob) URL.revokeObjectURL(src);
    },
  };
}

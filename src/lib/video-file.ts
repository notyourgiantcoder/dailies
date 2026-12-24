import { mediaPath } from "./api";
import { TRACK_KINDS, type TrackKind } from "./recording";
import { STORAGE_NAME } from "./storage-name";

/**
 * Whole videos, kept on this device. The editor needs all of a video several times over: to
 * play, for its timeline pictures, its sound, its preview and exports. This downloads it once
 * for all of them, or not at all when it was recorded here.
 */

const CACHE = `${STORAGE_NAME}-videos`;
/** The oldest go first once together they take more than this. */
const MAX_KEPT_BYTES = 1024 ** 3;

export type Progress = { received: number; total: number | null };
type Download = { file: Promise<Blob>; progress: Progress; listeners: Set<() => void> };
const downloads = new Map<string, Download>();

/** Some private windows refuse storage. Everything still works, by downloading. */
const openCache = () =>
  typeof caches === "undefined" ? Promise.resolve(null) : caches.open(CACHE).catch(() => null);

/** The video, if this device already has it. */
export async function keptVideo(id: string, kind: TrackKind): Promise<Blob | null> {
  const path = mediaPath(id, kind);
  const open = downloads.get(path);
  if (open) return open.file.catch(() => null);
  const cache = await openCache();
  const kept = await cache?.match(path).catch(() => undefined);
  return kept ? kept.blob() : null;
}

export async function keepVideo(id: string, kind: TrackKind, file: Blob) {
  const cache = await openCache();
  if (!cache || file.size === 0) return;
  try {
    const headers = { "Content-Type": file.type, "Content-Length": String(file.size) };
    await cache.put(mediaPath(id, kind), new Response(file, { headers }));
    await dropOldest(cache);
  } catch {
    // No room, which only means downloading it next time.
  }
}

async function dropOldest(cache: Cache) {
  let bytes = 0;
  for (const request of [...(await cache.keys())].reverse()) {
    bytes += Number((await cache.match(request))?.headers.get("Content-Length") ?? 0);
    if (bytes > MAX_KEPT_BYTES) await cache.delete(request);
  }
}

/** After a video is deleted, its copies go too. */
export async function forgetVideo(id: string) {
  const cache = await openCache();
  for (const kind of TRACK_KINDS) {
    downloads.delete(mediaPath(id, kind));
    await cache?.delete(mediaPath(id, kind)).catch(() => false);
  }
}

/** The whole video. Asking twice shares one download. */
export function videoFile(id: string, kind: TrackKind, onProgress?: (progress: Progress) => void) {
  const path = mediaPath(id, kind);
  let download = downloads.get(path);
  if (!download) {
    const started: Download = {
      file: keptVideo(id, kind).then((kept) => kept ?? fetchVideo(id, kind, started)),
      progress: { received: 0, total: null },
      listeners: new Set(),
    };
    started.file.catch(() => downloads.delete(path));
    downloads.set(path, started);
    download = started;
  }
  if (onProgress) {
    const { progress, listeners, file } = download;
    const tell = () => onProgress({ ...progress });
    listeners.add(tell);
    const stop = () => listeners.delete(tell);
    file.then(stop, stop);
  }
  return download.file;
}

async function fetchVideo(id: string, kind: TrackKind, { progress, listeners }: Download) {
  // From our own address, because some storage won't let a page read files from anywhere else.
  const response = await fetch(`${mediaPath(id, kind)}?direct`);
  if (!response.ok || !response.body) {
    throw new Error("The video couldn't be loaded. Check your connection and try again.");
  }
  progress.total = Number(response.headers.get("Content-Length")) || null;
  const counted = response.body.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        progress.received += chunk.byteLength;
        for (const listener of listeners) listener();
        controller.enqueue(chunk);
      },
    }),
  );
  const type = response.headers.get("Content-Type") ?? "video/mp4";
  const file = await new Response(counted, { headers: { "Content-Type": type } }).blob();
  if (progress.total !== null && file.size !== progress.total) {
    throw new Error("The video stopped loading partway. Check your connection and try again.");
  }
  void keepVideo(id, kind, file);
  return file;
}

/**
 * Recorders write MP4 as a chain of short fragments with no list of where they are, because
 * the list can't be known until the end. Without one, a browser finds its way by hopping from
 * fragment to fragment, one request each, before it shows anything. This writes that list (a
 * `sidx` box) at the front, so a video opens in a couple of requests however long it is.
 */

/** Kept free near the front of the file for the list. Room for over 1,300 fragments, or twice the longest video. */
export const INDEX_SPACE = 16 * 1024;

const BOX_HEADER = 8;
const SIDX_FIXED = 40;
const SIDX_ENTRY = 12;
/** Each fragment starts with a picture that needs no other. */
const STARTS_WITH_KEYFRAME = 0x90000000;

type Box = { type: string; start: number; end: number; body: number };
type Fragment = { size: number; startTime: number };

/** The boxes side by side in some bytes, stopping at anything that doesn't add up. */
function boxesIn(view: DataView, start = 0, end = view.byteLength): Box[] {
  const boxes: Box[] = [];
  for (let at = start; at + BOX_HEADER <= end;) {
    const box = boxAt(view, at, end);
    if (!box || box.end > end) break;
    boxes.push(box);
    at = box.end;
  }
  return boxes;
}

/** `fileEnd` is where a box that runs "to the end" stops. */
function boxAt(view: DataView, at: number, fileEnd: number): Box | null {
  const short = view.getUint32(at);
  const type = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + at + 4, 4));
  const isLong = short === 1;
  if (isLong && at + 16 > view.byteLength) return null;
  const size = isLong ? Number(view.getBigUint64(at + 8)) : short === 0 ? fileEnd - at : short;
  const header = isLong ? 16 : BOX_HEADER;
  return size < header ? null : { type, start: at, end: at + size, body: at + header };
}

const find = (view: DataView, parent: Box, type: string) =>
  boxesIn(view, parent.body, parent.end).find((box) => box.type === type);

const viewOf = async (file: Blob, start: number, end: number) =>
  new DataView(await file.slice(start, end).arrayBuffer());

/** Every box in the file itself, read a few bytes at a time. */
async function* walk(file: Blob) {
  for (let at = 0; at + BOX_HEADER <= file.size;) {
    const box = boxAt(await viewOf(file, at, at + 16), 0, file.size - at);
    if (!box) return;
    yield { type: box.type, start: at, end: at + box.end };
    at += box.end;
  }
}

/** Ticks per second for one track, from the file's opening description. */
function timescaleOf(moov: DataView, trackId: number) {
  const [root] = boxesIn(moov);
  for (const trak of boxesIn(moov, root.body, root.end).filter(({ type }) => type === "trak")) {
    const tkhd = find(moov, trak, "tkhd");
    const mdia = find(moov, trak, "mdia");
    const mdhd = mdia && find(moov, mdia, "mdhd");
    if (!tkhd || !mdhd) continue;
    const idAt = tkhd.body + (moov.getUint8(tkhd.body) === 1 ? 20 : 12);
    if (moov.getUint32(idAt) !== trackId) continue;
    return moov.getUint32(mdhd.body + (moov.getUint8(mdhd.body) === 1 ? 20 : 12));
  }
  return null;
}

/** When each track in a fragment starts, in that track's own ticks. */
function startTimes(moof: DataView) {
  const [root] = boxesIn(moof);
  const times = new Map<number, number>();
  for (const traf of boxesIn(moof, root.body, root.end).filter(({ type }) => type === "traf")) {
    const tfhd = find(moof, traf, "tfhd");
    const tfdt = find(moof, traf, "tfdt");
    if (!tfhd || !tfdt) continue;
    const isLong = moof.getUint8(tfdt.body) === 1;
    const time = isLong ? Number(moof.getBigUint64(tfdt.body + 4)) : moof.getUint32(tfdt.body + 4);
    times.set(moof.getUint32(tfhd.body + 4), time);
  }
  return times;
}

/** Where the list goes: straight after the file's opening description. */
async function endOfMoov(file: Blob) {
  for await (const box of walk(file)) {
    if (box.type === "moov") return box.end;
    if (box.type === "moof" || box.type === "mdat") return null;
  }
  return null;
}

function freeBox(size: number) {
  const bytes = new Uint8Array(size);
  new DataView(bytes.buffer).setUint32(0, size);
  bytes.set([0x66, 0x72, 0x65, 0x65], 4); // "free": players skip it.
  return bytes;
}

async function buildIndex(file: Blob, durationMs: number): Promise<Uint8Array<ArrayBuffer> | null> {
  let moov: DataView | null = null;
  let track: number | null = null;
  const fragments: Fragment[] = [];
  let fragmentsEnd = 0;
  for await (const { type, start, end } of walk(file)) {
    if (type === "moov") moov = await viewOf(file, start, end);
    if (type === "moof") {
      const times = startTimes(await viewOf(file, start, end));
      track ??= times.keys().next().value ?? null;
      const startTime = track === null ? undefined : times.get(track);
      if (startTime === undefined) return null;
      fragments.push({ size: 0, startTime });
    }
    const current = fragments.at(-1);
    if (current && (type === "moof" || type === "mdat")) {
      current.size += end - start;
      fragmentsEnd = end;
    } else if (current && type !== "mfra") return null;
  }
  if (!moov || track === null || fragments.length === 0) return null;
  // Cut short mid-fragment, so the list couldn't be trusted.
  if (fragmentsEnd > file.size) return null;
  const timescale = timescaleOf(moov, track);
  const size = SIDX_FIXED + fragments.length * SIDX_ENTRY;
  if (!timescale || size > INDEX_SPACE - BOX_HEADER) return null;

  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, size);
  bytes.set([0x73, 0x69, 0x64, 0x78], 4); // "sidx"
  view.setUint8(8, 1);
  view.setUint32(12, track);
  view.setUint32(16, timescale);
  view.setBigUint64(20, BigInt(fragments[0].startTime));
  view.setUint16(38, fragments.length);
  const ending = fragments[0].startTime + Math.round((durationMs / 1000) * timescale);
  fragments.forEach(({ size, startTime }, index) => {
    const next = fragments[index + 1]?.startTime ?? Math.max(ending, startTime + 1);
    const at = SIDX_FIXED + index * SIDX_ENTRY;
    view.setUint32(at, size);
    view.setUint32(at + 4, Math.max(0, next - startTime));
    view.setUint32(at + 8, STARTS_WITH_KEYFRAME);
  });
  return bytes;
}

/**
 * Adds `INDEX_SPACE` bytes to the start of an MP4: the index, or empty space until there is one.
 * Always that many, because storage wants parts of an exact size.
 */
async function insert(head: Blob, index: Uint8Array<ArrayBuffer> | null) {
  const at = (await endOfMoov(head)) ?? 0;
  const space = freeBox(INDEX_SPACE - (index?.length ?? 0));
  return new Blob([head.slice(0, at), space, ...(index ? [index] : []), head.slice(at)]);
}

/** Leaves room for the index, to be filled in once the whole file is known. */
export const withSpace = (head: Blob) => insert(head, null);

/** The same bytes with the index filled in, or null for a file that can't be listed. */
export async function withIndex(head: Blob, file: Blob, durationMs: number) {
  const index = await buildIndex(file, durationMs).catch(() => null);
  return index && insert(head, index);
}

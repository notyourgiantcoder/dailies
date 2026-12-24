import type { Recording } from "@/lib/recording";
import { mediaPath } from "@/lib/api";

/** Low, because it is only for reading the words: ten minutes comes to about 2 MB. */
const SPEECH_BITS_PER_SECOND = 24_000;

/**
 * The sound of a saved video as a small audio file, for writing its script later. Null when it
 * has none. This downloads the whole video, so call it only when someone asks.
 */
export async function speechOf(recording: Recording): Promise<Blob | null> {
  // Sound is kept with the screen, or with the camera when there is no screen.
  const kind = recording.tracks.screen ? "screen" : "camera";
  const [media, response] = await Promise.all([
    import("mediabunny"),
    fetch(`${mediaPath(recording.id, kind)}?direct`),
  ]);
  if (!response.ok) throw new Error("The video couldn't be loaded. Check your connection.");
  const input = new media.Input({
    source: new media.BlobSource(await response.blob()),
    formats: media.ALL_FORMATS,
  });
  if (!(await input.getPrimaryAudioTrack())) return null;

  const codec = await media.getFirstEncodableAudioCodec(["opus", "aac"]);
  if (!codec) throw new Error("This browser can't read the sound. Try Chrome or Edge.");
  const isOpus = codec === "opus";
  const target = new media.BufferTarget();
  const conversion = await media.Conversion.init({
    input,
    output: new media.Output({
      format: isOpus ? new media.WebMOutputFormat() : new media.Mp4OutputFormat(),
      target,
    }),
    video: { discard: true },
    audio: {
      codec,
      numberOfChannels: 1,
      sampleRate: isOpus ? 48_000 : 44_100,
      bitrate: SPEECH_BITS_PER_SECOND,
      forceTranscode: true,
    },
  });
  if (!conversion.isValid)
    throw new Error("This browser can't read the sound. Try Chrome or Edge.");
  await conversion.execute();
  return new Blob([target.buffer!], { type: isOpus ? "audio/webm" : "audio/mp4" });
}

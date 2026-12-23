import { api } from "@/lib/api";
import { openScreen } from "./capture";
import { packImage } from "@/render/export-image";
import type { Picture } from "@/render/background";

/** Browsers draw their own "sharing" bar for a moment, which would end up in the shot. */
const SETTLE_MS = 350;

/** Takes one still from a window, tab or screen, then stops sharing straight away. */
export async function grabScreen(): Promise<Picture> {
  const stream = await openScreen({ withSound: false });
  try {
    const video = Object.assign(document.createElement("video"), {
      srcObject: stream,
      muted: true,
      playsInline: true,
    });
    await video.play();
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    const image = await createImageBitmap(video);
    return { image, width: image.width, height: image.height };
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}

/** Uploads a picture and returns the id of its new page. */
export async function saveScreenshot(picture: Picture) {
  const { id } = await api.createScreenshot(await packImage(picture));
  return id;
}

import type { Picture } from "@/render/background";

/** Reads a picture from someone's computer, turned the right way up. */
export async function openImageFile(file: Blob): Promise<Picture> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  return { image, width: image.width, height: image.height };
}

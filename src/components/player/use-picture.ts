"use client";

import { useEffect, useState } from "react";
import { imagePath } from "@/lib/api";
import type { Edit } from "@/lib/edit";
import type { Picture } from "@/render/background";

const loaded = new Map<string, Promise<Picture>>();

/** Loads each address once, however many places show it. */
export function loadPicture(src: string) {
  let picture = loaded.get(src);
  if (!picture) {
    const image = new Image();
    image.src = src;
    picture = image
      .decode()
      .then(() => ({ image, width: image.naturalWidth, height: image.naturalHeight }));
    picture.catch(() => loaded.delete(src));
    loaded.set(src, picture);
  }
  return picture;
}

export function usePicture(src: string | null) {
  const [picture, setPicture] = useState<{ src: string; value: Picture } | null>(null);
  useEffect(() => {
    if (!src) return;
    let isCurrent = true;
    loadPicture(src)
      .then((value) => isCurrent && setPicture({ src, value }))
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [src]);
  return picture?.src === src ? picture.value : undefined;
}

export const backgroundPath = (recordingId: string, { background }: Pick<Edit, "background">) =>
  background.type === "image" ? imagePath(recordingId, "background", background.version) : null;

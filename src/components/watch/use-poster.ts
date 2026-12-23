"use client";

import { useEffect, useRef } from "react";
import type { Editor } from "@/components/editor/use-editor";
import { backgroundPath, loadPicture } from "@/components/player/use-picture";
import { api } from "@/lib/api";
import type { Recording } from "@/lib/recording";
import { renderVideoPoster } from "@/render/poster";

/** Waits for a pause in editing, so one session doesn't upload dozens of pictures. */
const QUIET_MS = 2500;

/** Keeps the link's preview up to date. The server drops the old one at every edit. */
export function usePoster(recording: Recording, { edit, status }: Editor, isOwner: boolean) {
  const isCurrent = useRef(Boolean(recording.posterVersion));
  const latest = useRef(recording);
  useEffect(() => void (latest.current = recording), [recording]);

  useEffect(() => {
    if (!isOwner) return;
    if (status !== "saved") {
      isCurrent.current = false;
      return;
    }
    if (isCurrent.current) return;

    let isWanted = true;
    const timer = setTimeout(async () => {
      try {
        const { id } = latest.current;
        const own = backgroundPath(id, edit);
        const background = own ? await loadPicture(own) : undefined;
        const poster = await renderVideoPoster(latest.current, edit, background);
        if (!isWanted) return;
        await api.saveImage(id, "poster", poster);
        if (isWanted) isCurrent.current = true;
      } catch {
        // The link works without a preview, so this isn't worth interrupting anyone for.
      }
    }, QUIET_MS);
    return () => {
      isWanted = false;
      clearTimeout(timer);
    };
  }, [edit, status, isOwner]);
}

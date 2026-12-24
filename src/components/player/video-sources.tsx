"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { mediaPath } from "@/lib/api";
import { type Recording, TRACK_KINDS, type TrackKind } from "@/lib/recording";
import { keptVideo, type Progress, videoFile } from "@/lib/video-file";

/** Past this, waiting for the whole file takes longer than playing it as it arrives. */
const MAX_WAIT_BYTES = 80 * 1024 * 1024;

type Sources = Partial<Record<TrackKind, string>>;
type VideoSources = {
  /** Where to play each video from. Missing while that's being worked out. */
  sources: Sources;
  /** From 0 to 1, while the editor downloads its copy. */
  progress: number | null;
};

const Context = createContext<VideoSources | null>(null);

/**
 * Where the videos on this page play from. Someone watching streams them. People who can edit
 * use this device's own copy if there is one, and the editor always gets one.
 */
export function VideoSourcesProvider({
  recording: { id, tracks },
  canEdit,
  isEditing,
  children,
}: {
  recording: Recording;
  canEdit: boolean;
  isEditing: boolean;
  children: ReactNode;
}) {
  const hasScreen = Boolean(tracks.screen);
  const hasCamera = Boolean(tracks.camera);
  const [local, setLocal] = useState<Sources>({});
  const [progress, setProgress] = useState<Partial<Record<TrackKind, Progress>>>({});

  useEffect(() => {
    if (!canEdit) return;
    let isCurrent = true;
    const made: string[] = [];
    const kinds = TRACK_KINDS.filter((kind) => (kind === "screen" ? hasScreen : hasCamera));
    const play = (kind: TrackKind, src: string) =>
      setLocal((current) => ({ ...current, [kind]: src }));
    for (const kind of kinds) {
      let isStreaming = false;
      const stream = () => {
        isStreaming = true;
        play(kind, mediaPath(id, kind));
      };
      const report = (next: Progress) => {
        if (!isCurrent || isStreaming) return;
        if ((next.total ?? 0) > MAX_WAIT_BYTES) stream();
        else setProgress((current) => ({ ...current, [kind]: next }));
      };
      (isEditing ? videoFile(id, kind, report) : keptVideo(id, kind))
        .then((file) => {
          if (!isCurrent || isStreaming) return;
          if (!file) return stream();
          const src = URL.createObjectURL(file);
          made.push(src);
          play(kind, src);
        })
        .catch(() => isCurrent && !isStreaming && stream());
    }
    return () => {
      isCurrent = false;
      setLocal({});
      setProgress({});
      for (const src of made) URL.revokeObjectURL(src);
    };
  }, [id, hasScreen, hasCamera, canEdit, isEditing]);

  const value = useMemo<VideoSources>(() => {
    if (!canEdit) return { sources: streamsOf(id), progress: null };
    const parts = Object.values(progress);
    const total = parts.reduce((sum, part) => sum + (part.total ?? 0), 0);
    const received = parts.reduce((sum, part) => sum + part.received, 0);
    return { sources: local, progress: total > 0 ? Math.min(1, received / total) : null };
  }, [id, canEdit, local, progress]);

  return <Context value={value}>{children}</Context>;
}

const streamsOf = (id: string): Sources => ({
  screen: mediaPath(id, "screen"),
  camera: mediaPath(id, "camera"),
});

/** Anywhere without a provider, such as an embed, just streams. */
export function useVideoSources(id: string): VideoSources {
  const provided = useContext(Context);
  return useMemo(() => provided ?? { sources: streamsOf(id), progress: null }, [provided, id]);
}

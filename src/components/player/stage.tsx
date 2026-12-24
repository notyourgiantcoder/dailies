"use client";

import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Edit } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import type { Picture } from "@/render/background";
import { type Boxes, mixBoxes, type Size, stageRatio } from "@/render/geometry";
import { clipsOf, keptShare } from "@/lib/timeline";
import { scriptOf, subtitleWords } from "@/lib/script";
import { toCaptions } from "@/lib/words";
import {
  createSceneRenderer,
  finishFrame,
  type Frame,
  needsMask,
  planFrame,
  type Ratio,
  ratiosOf,
  type Sources,
} from "@/render/scene";
import { createPersonSegmenter, type PersonSegmenter, usesPerson } from "@/render/segment";
import { LoadingBoxes } from "./loading-boxes";
import type { Playback } from "./playback";
import { backgroundPath, usePicture } from "./use-picture";
import { ReadableVideo } from "./readable-video";
import { useSize } from "./use-size";
import { useVideoSources } from "./video-sources";

const MAX_PIXELS_WIDE = 2560;
const GLIDE_MS = 450;
const GLIDE_STEP = 0.28;

/** Fills its parent, which should have the stage's shape. `children` get what's needed to sit on top. */
type StageProps = {
  recording: Recording;
  edit: Edit;
  /** Missing for a screenshot. */
  playback?: Playback;
  isEditing?: boolean;
  /** Shows the whole picture while someone picks where to zoom. */
  ignoreZoom?: boolean;
  onRatio: (ratio: Ratio) => void;
  children?: (size: Size) => ReactNode;
  still?: Picture;
};

/** Draws a recording with its edits applied. Used for watching and for editing. */
export function Stage({
  recording,
  edit,
  playback,
  isEditing = false,
  ignoreZoom,
  onRatio,
  children,
  still,
}: StageProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const screen = useRef<HTMLVideoElement>(null);
  const camera = useRef<HTMLVideoElement>(null);
  const size = useSize(root);
  const { sources, progress } = useVideoSources(recording.id);
  const [render] = useState(createSceneRenderer);
  const captions = useMemo(() => {
    const clips = clipsOf(edit.clips, recording.durationMs);
    const script = scriptOf(recording.ai, edit.script);
    return toCaptions(subtitleWords(script, (word) => keptShare(clips, word) >= 0.5));
  }, [recording.ai, recording.durationMs, edit.clips, edit.script]);
  const background = usePicture(backgroundPath(recording.id, edit));
  const hasScreen = Boolean(recording.tracks.screen);
  const hasCamera = Boolean(recording.tracks.camera);
  const [isLoaded, setIsLoaded] = useState(!playback);
  const [hasFailed, setHasFailed] = useState(false);
  const [ratio, setRatio] = useState(() => expectedRatios({}, hasScreen, hasCamera));
  const segmenter = usePersonSegmenter(hasCamera && usesPerson(edit));
  const checkLoaded = () => {
    const videos = [screen.current, camera.current].filter((video) => video !== null);
    if (videos.every((video) => video.readyState >= 2)) setIsLoaded(true);
  };
  // A fast server can finish loading before the page wakes up, and that event isn't sent again.
  useEffect(() => {
    const videos = [screen.current, camera.current].filter((video) => video !== null);
    if (videos.length === 0 || videos.some((video) => video.readyState < 2)) return;
    const timer = setTimeout(() => setIsLoaded(true));
    return () => clearTimeout(timer);
  }, []);

  // Everything a redraw needs, so drawing never waits for React.
  const drawn = useRef<{ boxes: Boxes | null; stage: Size | null; glideUntil: number }>({
    boxes: null,
    stage: null,
    glideUntil: 0,
  });
  const draw = useMemo(() => {
    return (timeMs: number | null) => {
      const ctx = canvas.current?.getContext("2d");
      if (!ctx) return;
      const stage = { width: ctx.canvas.width, height: ctx.canvas.height };
      const last = drawn.current;
      const isSameSize = last.stage?.width === stage.width && last.stage.height === stage.height;
      if (!isSameSize) last.boxes = null;
      // Mid-jump there is no picture for a moment. Keeping the last one avoids a flash.
      if (isSameSize && [screen.current, camera.current].some(isBetweenPictures)) return;
      const sources: Sources = {
        screen: still ?? pictureOf(screen.current),
        camera: pictureOf(camera.current),
        background,
      };
      const raw = expectedRatios(sources, hasScreen, hasCamera);
      let frame: Frame = planFrame(edit, stage, raw, timeMs, { ignoreZoom });
      if (last.boxes && performance.now() < last.glideUntil) {
        const boxes = mixBoxes(last.boxes, frame.boxes, GLIDE_STEP);
        frame = finishFrame({ ...frame, edit, raw, boxes });
      }
      if (segmenter && sources.camera && needsMask(edit, frame)) {
        const { image, width, height } = sources.camera;
        sources.cameraMask = segmenter.maskOf(image, width, height);
      }
      last.boxes = frame.boxes;
      last.stage = stage;
      const isSolid = isEditing && !playback?.getState().isPlaying;
      render(ctx, edit, sources, frame, { isSolid, captions });
    };
  }, [
    edit,
    ignoreZoom,
    background,
    still,
    hasScreen,
    hasCamera,
    render,
    isEditing,
    playback,
    captions,
    segmenter,
  ]);

  useEffect(() => {
    if (!playback) return;
    const main = screen.current ?? camera.current;
    if (!main) return;
    return playback.attach(main, screen.current ? camera.current : null);
  }, [playback]);

  useEffect(() => playback?.onFrame(draw), [playback, draw]);

  // After a change, boxes glide to their new places instead of jumping.
  const lastEdit = useRef(edit);
  useLayoutEffect(() => {
    if (lastEdit.current !== edit) drawn.current.glideUntil = performance.now() + GLIDE_MS;
    lastEdit.current = edit;
    let request = 0;
    const tick = () => {
      draw(playback ? playback.getState().timeMs : null);
      if (performance.now() < drawn.current.glideUntil) request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [draw, edit, playback, size]);

  // Words drawn before their font arrives would keep the wrong one.
  useEffect(() => {
    void document.fonts
      .load('650 20px "Instrument Sans Variable"')
      .then(() => draw(playback ? playback.getState().timeMs : null));
  }, [draw, playback]);

  const density = size ? Math.min(devicePixelRatio, MAX_PIXELS_WIDE / size.width) : 1;
  const reportRatio = () => {
    const known = {
      screen: hasScreen ? ratioOf(screen.current) : undefined,
      camera: hasCamera ? ratioOf(camera.current) : undefined,
    };
    setRatio(known);
    onRatio(known);
  };
  // Kept out of sight rather than hidden, because browsers stop decoding hidden videos.
  const video = "pointer-events-none absolute top-0 left-0 size-px opacity-0";

  return (
    <div ref={root} className="absolute inset-0">
      {playback && hasScreen && (
        <ReadableVideo
          ref={screen}
          src={sources.screen}
          className={video}
          preload="auto"
          playsInline
          onLoadedMetadata={reportRatio}
          onLoadedData={checkLoaded}
          onCanPlay={checkLoaded}
          onError={() => setHasFailed(true)}
        />
      )}
      {playback && hasCamera && (
        <ReadableVideo
          ref={camera}
          src={sources.camera}
          className={video}
          preload="auto"
          playsInline
          muted={hasScreen}
          onLoadedMetadata={reportRatio}
          onLoadedData={checkLoaded}
          onCanPlay={checkLoaded}
          onError={() => setHasFailed(true)}
        />
      )}
      {size && (
        <canvas
          ref={canvas}
          width={Math.round(size.width * density)}
          height={Math.round(size.height * density)}
          role="img"
          aria-label={recording.title}
          onClick={playback?.toggle}
          className="absolute inset-0 size-full"
        />
      )}
      {size && playback && (
        <LoadingBoxes
          boxes={planFrame(edit, size, ratio, 0).boxes}
          isLoaded={isLoaded}
          progress={progress}
          hasFailed={hasFailed}
        />
      )}
      {size && children?.(size)}
    </div>
  );
}

/** Loads the person finder the first time a cut-out or camera effect is needed, and keeps it while it is. */
function usePersonSegmenter(isNeeded: boolean) {
  const [segmenter, setSegmenter] = useState<PersonSegmenter | null>(null);
  useEffect(() => {
    if (!isNeeded) return;
    let made: PersonSegmenter | null = null;
    let isGone = false;
    createPersonSegmenter()
      .then((ready) => {
        if (isGone) return ready.close();
        made = ready;
        setSegmenter(ready);
      })
      // Without it, cut-outs show the camera in a plain box, and hidden rooms stay hidden.
      .catch((error: unknown) => console.warn("Couldn't load the person finder", error));
    return () => {
      isGone = true;
      made?.close();
      setSegmenter(null);
    };
  }, [isNeeded]);
  return segmenter;
}

const isBetweenPictures = (video: HTMLVideoElement | null) =>
  Boolean(video?.videoWidth) && video!.readyState < 2;

function pictureOf(video: HTMLVideoElement | null): Picture | undefined {
  if (!video || video.readyState < 2 || !video.videoWidth) return undefined;
  return { image: video, width: video.videoWidth, height: video.videoHeight };
}

const ratioOf = (video: HTMLVideoElement | null) =>
  video?.videoWidth ? video.videoWidth / video.videoHeight : 16 / 9;

/** Assumes a usual shape until a video loads, so the layout doesn't flip about. */
function expectedRatios(sources: Sources, hasScreen: boolean, hasCamera: boolean): Ratio {
  const known = ratiosOf(sources);
  return {
    screen: hasScreen ? (known.screen ?? 16 / 9) : undefined,
    camera: hasCamera ? (known.camera ?? 16 / 9) : undefined,
  };
}

/** The shape the stage should have for this edit. */
export function shapeOf(edit: Edit, ratio: Ratio) {
  const picture = (ratio.screen ?? ratio.camera ?? 16 / 9) * (edit.crop.width / edit.crop.height);
  return stageRatio(edit, picture);
}

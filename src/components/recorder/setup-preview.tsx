import { Monitor, UserRound } from "lucide-react";
import { BOX, layoutBoxes } from "@/components/player/layout";
import { type BackdropId, backdropStyle } from "@/lib/backdrops";
import { DEFAULT_EDIT } from "@/lib/recording";
import { LiveVideo } from "./live-video";

const RATIOS = { screen: 16 / 9, camera: 16 / 9 };

/** How the finished video will be framed, using the same layout as the player. */
export function SetupPreview({
  backdrop,
  hasScreen,
  hasCamera,
  camera,
}: {
  backdrop: BackdropId;
  hasScreen: boolean;
  hasCamera: boolean;
  camera: MediaStream | null;
}) {
  const layout = hasScreen ? (hasCamera ? "both" : "screen") : "camera";
  const boxes = layoutBoxes(layout, DEFAULT_EDIT, RATIOS);
  return (
    <div
      style={backdropStyle(backdrop)}
      className="set relative aspect-video overflow-hidden [container-type:size]"
    >
      {hasScreen && (
        <div style={boxes.screen} className={`${BOX} !bg-panel`}>
          <div className="flex size-full flex-col items-center justify-center gap-3 text-soft">
            <Monitor className="size-10" strokeWidth={1.5} />
            <p>You&apos;ll choose a window, tab or screen next</p>
          </div>
        </div>
      )}
      {hasCamera && (
        <div style={boxes.camera} className={`${BOX} !bg-ink text-panel`}>
          {camera ? (
            <LiveVideo stream={camera} className="size-full -scale-x-100 object-cover" />
          ) : (
            <UserRound className="absolute inset-0 m-auto size-2/5" strokeWidth={1.5} />
          )}
        </div>
      )}
      {!hasScreen && !hasCamera && (
        <p className="absolute inset-0 grid place-items-center text-lg font-medium">
          Turn on your screen or camera to start
        </p>
      )}
    </div>
  );
}

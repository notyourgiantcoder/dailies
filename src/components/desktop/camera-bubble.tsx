"use client";

import { CameraOff, CaretsToAxisDashedVertical, LoaderCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LiveVideo } from "@/components/recorder/live-video";
import type { DesktopBridge } from "@/lib/desktop";
import { cameraConstraints } from "@/recorder/capture";
import { hasEffects } from "@/render/camera-effects";
import { EffectsVideo } from "./effects-video";
import { useTakeEffects } from "./take-choices";

const SIZES = ["small", "medium", "large"] as const;
type Size = (typeof SIZES)[number];
const LETTER: Record<Size, string> = { small: "S", medium: "M", large: "L" };

/** The desktop app sizes the window; this reads it back. */
function sizeOf(width: number): Size {
  return width < 200 ? "small" : width < 280 ? "medium" : "large";
}

const TOOL =
  "grid size-7 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white [&_svg]:size-3.5";

/**
 * You, in a circle that floats above every app. Drag it anywhere. It is left out of the screen
 * video because the camera is recorded on its own, and Studio puts it back wherever you like.
 */
export function CameraBubble({ desktop, deviceId }: { desktop: DesktopBridge; deviceId?: string }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [failed, setFailed] = useState(false);
  const [isMirrored, setIsMirrored] = useState(true);
  const [size, setSize] = useState<Size>("medium");
  // Picked in the launcher, and shown here as they'll look in the video.
  const [effects] = useTakeEffects();

  useEffect(() => {
    const read = () => setSize(sizeOf(window.innerWidth));
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  useEffect(() => {
    let opened: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: cameraConstraints(deviceId) })
      .then((next) => {
        if (cancelled) return next.getTracks().forEach((track) => track.stop());
        opened = next;
        setStream(next);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      opened?.getTracks().forEach((track) => track.stop());
    };
  }, [deviceId]);

  const nextSize = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length];

  return (
    <div className="group relative h-dvh w-dvw p-2 select-none">
      <div className="size-full overflow-hidden rounded-full bg-[#15131b] shadow-[0_10px_30px_rgb(0_0_0/0.45),0_0_0_1px_rgb(255_255_255/0.18)] [-webkit-app-region:drag]">
        {stream ? (
          <div className={`size-full ${isMirrored ? "-scale-x-100" : ""}`}>
            {hasEffects(effects) ? (
              <EffectsVideo stream={stream} effects={effects} />
            ) : (
              <LiveVideo stream={stream} className="size-full object-cover" />
            )}
          </div>
        ) : (
          <div className="grid size-full place-items-center p-6 text-center text-xs font-medium text-white/70">
            {failed ? (
              <span className="grid justify-items-center gap-1.5">
                <CameraOff className="size-5" />
                Camera busy or blocked
              </span>
            ) : (
              <LoaderCircle className="size-5 animate-spin" />
            )}
          </div>
        )}
      </div>
      <div className="rec-bar absolute bottom-3 left-1/2 flex -translate-x-1/2 translate-y-1 items-center gap-0.5 rounded-full p-1 text-white opacity-0 transition-[opacity,translate] duration-200 group-hover:translate-y-0 group-hover:opacity-100 [-webkit-app-region:no-drag]">
        <button
          type="button"
          aria-label={`Make the camera ${nextSize}`}
          title={`Size: ${size}. Click for ${nextSize}.`}
          onClick={() => desktop.setCameraSize(nextSize)}
          className={`${TOOL} text-[0.6875rem] font-bold`}
        >
          {LETTER[size]}
        </button>
        <button
          type="button"
          aria-label="Mirror the preview"
          aria-pressed={isMirrored}
          title="Mirror the preview. The video isn't changed."
          onClick={() => setIsMirrored(!isMirrored)}
          className={TOOL}
        >
          <CaretsToAxisDashedVertical />
        </button>
        <button
          type="button"
          aria-label="Hide the camera bubble"
          title="Turn the camera off"
          onClick={() => desktop.setCamera(null)}
          className={TOOL}
        >
          <X />
        </button>
      </div>
    </div>
  );
}

"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { useRef, useState } from "react";
import { BOX, GLIDE, layoutBoxes } from "@/components/player/layout";
import { useCameraDrag } from "@/components/player/use-camera-drag";
import { LAYOUTS, SHAPES } from "@/components/studio/options";
import { BackdropPicker } from "@/components/ui/backdrop-picker";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { type BackdropId, backdropStyle } from "@/lib/backdrops";
import { DEFAULT_EDIT, type Edit } from "@/lib/recording";
import { zoomTransform } from "@/lib/timeline";
import { SampleCamera, SampleScreen } from "./sample-recording";

const RATIOS = { screen: 16 / 9.4, camera: 16 / 9 };
/** Lands on the violet "Doors open" row. */
const ZOOM = { scale: 1.9, x: 0.42, y: 0.84 };
const NO_ZOOM = { scale: 1, x: 0.5, y: 0.5 };

/** A working piece of Studio on a drawn recording. It uses the real layout code. */
export function StudioDemo({
  backdrop,
  onBackdropChange,
}: {
  backdrop: BackdropId;
  onBackdropChange: (id: BackdropId) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [edit, setEdit] = useState<Edit>(DEFAULT_EDIT);
  const [isZoomed, setIsZoomed] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);

  const setCamera = (camera: Partial<Edit["camera"]>) =>
    setEdit((current) => ({ ...current, camera: { ...current.camera, ...camera } }));

  const isBubble = edit.layout === "both";
  const { isDragging, onPointerDown } = useCameraDrag(
    stage,
    edit.camera,
    isBubble
      ? (x, y) => {
          setCamera({ x, y });
          setHasDragged(true);
        }
      : undefined,
  );
  const boxes = layoutBoxes(edit.layout, edit, RATIOS);

  return (
    <section aria-label="Try Studio" className="mat overflow-hidden">
      <div
        ref={stage}
        style={backdropStyle(backdrop)}
        className="set relative aspect-video w-full overflow-hidden [container-type:size]"
      >
        <div style={boxes.screen} className={`${BOX} ${GLIDE}`}>
          <div
            style={{ transform: zoomTransform(isZoomed ? ZOOM : NO_ZOOM) }}
            className="size-full origin-top-left transition-transform duration-700 ease-[cubic-bezier(0.3,0,0.1,1)]"
          >
            <SampleScreen />
          </div>
        </div>
        <div
          style={boxes.camera}
          onPointerDown={onPointerDown}
          className={`${BOX} ${isDragging ? "" : GLIDE} ${
            isBubble ? "cursor-grab touch-none active:cursor-grabbing" : ""
          }`}
        >
          <SampleCamera />
        </div>
        {isBubble && !hasDragged && (
          <span className="pointer-events-none absolute right-[23%] bottom-[7%] rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-panel max-sm:px-2 max-sm:py-1 max-sm:text-xs">
            Drag the camera
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Choices
            name="Layout"
            options={LAYOUTS}
            value={edit.layout}
            onChange={(layout) => setEdit((current) => ({ ...current, layout }))}
          />
          {isBubble && (
            <Choices
              name="Camera shape"
              options={SHAPES}
              value={edit.camera.shape}
              onChange={(shape) => setCamera({ shape })}
            />
          )}
          <Button aria-pressed={isZoomed} onClick={() => setIsZoomed(!isZoomed)}>
            {isZoomed ? <ZoomOut /> : <ZoomIn />}
            {isZoomed ? "Zoom out" : "Zoom in"}
          </Button>
        </div>
        <BackdropPicker value={backdrop} onChange={onBackdropChange} className="!gap-0.5" />
      </div>
    </section>
  );
}

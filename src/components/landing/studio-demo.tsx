"use client";

import { MousePointer2, Pause, Play, ZoomIn, ZoomOut } from "lucide-react";
import { type SyntheticEvent, useRef, useState } from "react";
import { BOX, GLIDE, layoutBoxes } from "@/components/player/layout";
import { useCameraDrag } from "@/components/player/use-camera-drag";
import { LAYOUTS, SHAPES } from "@/components/studio/options";
import { BackdropPicker } from "@/components/ui/backdrop-picker";
import { Button, IconButton } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { type BackdropId, backdropStyle, DEFAULT_BACKDROP } from "@/lib/backdrops";
import { DEFAULT_EDIT, type Edit } from "@/lib/recording";
import { zoomTransform } from "@/lib/timeline";
import { SampleCamera, SampleScreen } from "./sample-recording";
import { useAutopilot } from "./use-autopilot";

const RATIOS = { screen: 16 / 9.4, camera: 16 / 9 };
/** Lands on the violet "Doors open" row. */
const ZOOM = { scale: 1.9, x: 0.42, y: 0.84 };
const NO_ZOOM = { scale: 1, x: 0.5, y: 0.5 };

/** A working piece of Studio on a drawn recording. It uses the real layout code. */
export function StudioDemo() {
  const [backdrop, setBackdrop] = useState<BackdropId>(DEFAULT_BACKDROP);
  const demo = useRef<HTMLElement>(null);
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

  const setLayout = (layout: Edit["layout"]) => setEdit((current) => ({ ...current, layout }));
  const autopilot = useAutopilot(demo, [
    { target: "camera-bubble", run: () => setCamera({ x: 0.14, y: 0.76 }) },
    { target: "cobalt", run: () => setBackdrop("cobalt") },
    { target: "zoom", run: () => setIsZoomed(true) },
    { target: "rounded", run: () => setCamera({ shape: "rounded" }) },
    { target: "zoom", run: () => setIsZoomed(false) },
    { target: "split", run: () => setLayout("split") },
    { target: "butter", run: () => setBackdrop("butter") },
    {
      target: "both",
      run: () => {
        setLayout("both");
        setCamera(DEFAULT_EDIT.camera);
      },
    },
    { target: "iris", run: () => setBackdrop("iris") },
  ]);
  /** Any touch of the demo hands it over, except on its own play button. */
  const takeOver = (event: SyntheticEvent) => {
    if (!(event.target as Element).closest("[data-autopilot]")) autopilot.setIsOn(false);
  };

  return (
    <section
      ref={demo}
      aria-label="Try Studio"
      onPointerDownCapture={takeOver}
      onKeyDownCapture={takeOver}
      className="mat relative"
    >
      <div
        ref={stage}
        style={backdropStyle(backdrop)}
        className="set relative aspect-video w-full overflow-hidden rounded-t-[1.25rem] [container-type:size]"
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
          data-demo="camera-bubble"
          onPointerDown={onPointerDown}
          className={`${BOX} ${isDragging ? "" : GLIDE} ${
            isBubble ? "cursor-grab touch-none active:cursor-grabbing" : ""
          }`}
        >
          <SampleCamera />
        </div>
        {isBubble && !hasDragged && !autopilot.isOn && (
          <span className="pointer-events-none absolute right-[23%] bottom-[7%] rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-panel max-sm:px-2 max-sm:py-1 max-sm:text-xs">
            Drag the camera
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Choices name="Layout" options={LAYOUTS} value={edit.layout} onChange={setLayout} />
          {isBubble && (
            <Choices
              name="Camera shape"
              options={SHAPES}
              value={edit.camera.shape}
              onChange={(shape) => setCamera({ shape })}
            />
          )}
          <Button data-demo="zoom" aria-pressed={isZoomed} onClick={() => setIsZoomed(!isZoomed)}>
            {isZoomed ? <ZoomOut /> : <ZoomIn />}
            {isZoomed ? "Zoom out" : "Zoom in"}
          </Button>
        </div>
        <BackdropPicker value={backdrop} onChange={setBackdrop} className="!gap-0.5" />
      </div>
      <IconButton
        label={autopilot.isOn ? "Pause the demo" : "Play the demo"}
        onClick={() => autopilot.setIsOn(!autopilot.isOn)}
        data-autopilot
        className="absolute top-3 right-3 !size-9 !rounded-full bg-panel/85"
      >
        {autopilot.isOn ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </IconButton>
      {autopilot.pointer && (
        <MousePointer2
          aria-hidden="true"
          style={{
            transform: `translate(${autopilot.pointer.x}px, ${autopilot.pointer.y}px) scale(${autopilot.isPressing ? 0.78 : 1})`,
          }}
          className="demo-pointer pointer-events-none absolute top-0 left-0 z-20 size-7 fill-ink text-panel drop-shadow-lg"
        />
      )}
    </section>
  );
}

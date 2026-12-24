"use client";

import { nanoid } from "nanoid";
import { type CSSProperties, type PointerEvent, useMemo, useRef } from "react";
import { startDrag } from "@/components/ui/start-drag";
import { type Edit, isFreehand, MAX_POINTS, type Mark, type MarkType, type Zoom } from "@/lib/edit";
import { clamp, type Range, zoomCentre } from "@/lib/timeline";
import { newCanvas } from "@/render/blur";
import { cameraLimits, type Rect, type Size } from "@/render/geometry";
import { placeMark, textBox, upright } from "@/render/marks";
import type { Frame } from "@/render/scene";
import { markName } from "./options";
import { type Select, type Selection, updateItem } from "./selection";
import type { ChangeEdit } from "./use-editor";

const SMALLEST_DRAG = 6;

const at = ({ x, y, width, height }: Rect): CSSProperties => ({
  left: x,
  top: y,
  width,
  height,
});

/** New marks start out looking right for their type. */
const NEW_MARK: Record<MarkType, Pick<Mark, "color" | "strength" | "isFilled" | "text">> = {
  arrow: { color: "#ff4d5e", strength: 0.45, isFilled: false, text: "" },
  line: { color: "#ff4d5e", strength: 0.35, isFilled: false, text: "" },
  pen: { color: "#ff4d5e", strength: 0.3, isFilled: false, text: "" },
  highlighter: { color: "#ffd60a", strength: 0.5, isFilled: false, text: "" },
  step: { color: "#ff4d5e", strength: 0.5, isFilled: true, text: "1" },
  box: { color: "#ff4d5e", strength: 0.3, isFilled: false, text: "" },
  ellipse: { color: "#ff4d5e", strength: 0.3, isFilled: false, text: "" },
  text: { color: "#4f9a0a", strength: 0.5, isFilled: true, text: "Your text" },
  blur: { color: "#15161a", strength: 0.5, isFilled: false, text: "" },
  pixelate: { color: "#15161a", strength: 0.4, isFilled: false, text: "" },
  spotlight: { color: "#15161a", strength: 0.5, isFilled: false, text: "" },
};
const TEXT_HEIGHT = 0.07;
/** A step's size, as a share of the picture's height. */
const STEP_SIZE = 0.075;
/** Points closer together than this, in pixels, add nothing to a scribble. */
const POINT_SPACING = 2;

/** A scribble's box, and its points as fractions of that box. Long ones are thinned out. */
export function fitPath(points: [number, number][]) {
  let kept = points;
  while (kept.length > MAX_POINTS) kept = kept.filter((_, index) => index % 2 === 0);
  const xs = kept.map(([x]) => x);
  const ys = kept.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const width = Math.max(Math.max(...xs) - x, 1e-4);
  const height = Math.max(Math.max(...ys) - y, 1e-4);
  const round = (value: number) => Math.round(clamp(value, 0, 1) * 10000) / 10000;
  return {
    x,
    y,
    width,
    height,
    points: kept.map(([px, py]): [number, number] => [
      round((px - x) / width),
      round((py - y) / height),
    ]),
  };
}

type Props = {
  size: Size;
  frame: Frame;
  edit: Edit;
  change: ChangeEdit;
  selection: Selection;
  onSelect: Select;
  /** The mark being drawn, if any. */
  /** The playhead, for zooms that move. */
  timeMs: number;
  tool: MarkType | null;
  onDrawn: () => void;
  /** When a new mark shows. Screenshots have no time, so theirs is ignored. */
  newMarkTime: Range;
  /** Marks that can be seen right now. */
  marks: Mark[];
};

/** Everything you can grab on the canvas. The picture itself is drawn underneath. */
export function CanvasOverlay(props: Props) {
  const { size, frame, edit, change, selection, onSelect, tool, onDrawn, newMarkTime } = props;
  const root = useRef<HTMLDivElement>(null);
  const zoom =
    selection?.list === "zooms" ? edit.zooms.find(({ id }) => id === selection.id) : undefined;

  const drawMark = (event: PointerEvent<HTMLElement>) => {
    if (!tool || event.button !== 0) return;
    const box = root.current!.getBoundingClientRect();
    const { picture } = frame;
    const x = (event.clientX - box.left - picture.x) / picture.width;
    const y = (event.clientY - box.top - picture.y) / picture.height;
    const mark: Mark = {
      id: nanoid(8),
      type: tool,
      x: clamp(x, -1, 2),
      y: clamp(y, -1, 2),
      width: 0,
      height: 0,
      ...NEW_MARK[tool],
      ...newMarkTime,
    };
    const place = (changes: Partial<Mark>) => {
      change((current) => {
        const others = current.marks.filter(({ id }) => id !== mark.id);
        return { ...current, marks: [...others, { ...mark, ...changes }] };
      });
      onSelect({ list: "marks", id: mark.id });
    };
    if (tool === "text") {
      // Otherwise this press would take the cursor out of the box that is about to open.
      event.preventDefault();
      place({ y: mark.y - TEXT_HEIGHT / 2, width: 0.2, height: TEXT_HEIGHT });
      return onDrawn();
    }
    if (tool === "step") {
      // Numbered in the order they're placed, after the highest number already there.
      const numbers = edit.marks
        .filter((other) => other.type === "step")
        .map((other) => Number.parseInt(other.text, 10) || 0);
      const width = (STEP_SIZE * picture.height) / picture.width;
      place({
        x: mark.x - width / 2,
        y: mark.y - STEP_SIZE / 2,
        width,
        height: STEP_SIZE,
        text: String(Math.max(0, ...numbers) + 1),
      });
      return onDrawn();
    }
    if (isFreehand(tool)) {
      const path: [number, number][] = [[mark.x, mark.y]];
      let last = { dx: 0, dy: 0 };
      place({ ...fitPath(path) });
      startDrag(event, {
        onMove: (dx, dy) => {
          if (Math.hypot(dx - last.dx, dy - last.dy) < POINT_SPACING) return;
          last = { dx, dy };
          path.push([mark.x + dx / picture.width, mark.y + dy / picture.height]);
          place(fitPath(path));
        },
        onEnd: onDrawn,
      });
      return;
    }
    startDrag(event, {
      onMove: (dx, dy) => {
        if (Math.hypot(dx, dy) < SMALLEST_DRAG) return;
        place({
          width: clamp(dx / picture.width, -3, 3),
          height: clamp(dy / picture.height, -3, 3),
        });
      },
      onEnd: onDrawn,
    });
  };

  return (
    <div
      ref={root}
      onPointerDown={(event) => {
        if (tool) drawMark(event);
        else if (event.target === event.currentTarget) onSelect(null);
      }}
      className={`absolute inset-0 overflow-hidden ${tool ? "cursor-crosshair touch-none [&_*]:pointer-events-none" : ""}`}
    >
      <CameraHandle size={size} frame={frame} edit={edit} change={change} />
      {props.marks.map((mark) => (
        <MarkHandle
          key={mark.id}
          mark={mark}
          picture={frame.picture}
          isSelected={selection?.id === mark.id}
          onSelect={() => onSelect({ list: "marks", id: mark.id })}
          onChange={(changes) => change((c) => updateItem(c, "marks", mark.id, changes))}
        />
      ))}
      {zoom && (
        <ZoomHandle
          zoom={zoom}
          centre={zoomCentre(zoom, props.timeMs)}
          view={frame.view}
          onChange={(centre) =>
            // Placed by hand, it stays put rather than following the pointer.
            change((c) => updateItem(c, "zooms", zoom.id, { ...centre, path: undefined }))
          }
        />
      )}
    </div>
  );
}

function CameraHandle({
  size,
  frame,
  edit,
  change,
}: Pick<Props, "size" | "frame" | "edit" | "change">) {
  const box = frame.boxes.camera;
  const { camera } = edit;
  const isBubble = frame.main === "screen" && box.opacity === 1 && box.width < size.width * 0.5;
  if (!isBubble || edit.layout !== "both") return null;
  const limits = cameraLimits(camera, size);

  return (
    <div
      data-testid="camera-handle"
      style={{ ...at(box), borderRadius: box.radius }}
      onPointerDown={(event) =>
        startDrag(event, {
          onMove: (dx, dy) =>
            change((current) => ({
              ...current,
              camera: {
                ...current.camera,
                x: clamp(camera.x + dx / size.width, limits.minX, limits.maxX),
                y: clamp(camera.y + dy / size.height, limits.minY, limits.maxY),
              },
            })),
        })
      }
      className="absolute cursor-grab touch-none ring-accent transition-shadow hover:ring-[2.5px] active:cursor-grabbing"
    />
  );
}

const CORNERS = [
  { x: 0, y: 0, cursor: "cursor-nwse-resize" },
  { x: 1, y: 0, cursor: "cursor-nesw-resize" },
  { x: 0, y: 1, cursor: "cursor-nesw-resize" },
  { x: 1, y: 1, cursor: "cursor-nwse-resize" },
];

function MarkHandle({
  mark,
  picture,
  isSelected,
  onSelect,
  onChange,
}: {
  mark: Mark;
  picture: Rect;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (changes: Partial<Mark>) => void;
}) {
  const ruler = useMemo(() => newCanvas({ width: 1, height: 1 }).ctx, []);
  const { type } = mark;
  const placed = type === "text" ? textBox(ruler, mark, picture).box : placeMark(mark, picture);
  const box = upright(placed);
  const isLine = type === "arrow" || type === "line";
  const corners =
    type === "text" || type === "step"
      ? CORNERS.slice(3)
      : isLine
        ? [CORNERS[0], CORNERS[3]]
        : CORNERS;

  const move = (event: PointerEvent<HTMLElement>) => {
    onSelect();
    startDrag(event, {
      onMove: (dx, dy) =>
        onChange({
          x: clamp(mark.x + dx / picture.width, -1, 2),
          y: clamp(mark.y + dy / picture.height, -1, 2),
        }),
    });
  };

  const resize = (event: PointerEvent<HTMLElement>, corner: (typeof CORNERS)[number]) =>
    startDrag(event, {
      onMove: (dx, dy) => {
        if (type === "text") {
          const scale = Math.max(0.15, (box.height + dy) / box.height);
          return onChange({ height: clamp(mark.height * scale, 0.01, 1) });
        }
        if (type === "step") {
          const scale = Math.max(0.3, (box.height + Math.max(dx, dy)) / box.height);
          const height = clamp(mark.height * scale, 0.02, 0.4);
          return onChange({
            x: mark.x + (mark.width - mark.width * (height / mark.height)) / 2,
            y: mark.y + (mark.height - height) / 2,
            width: mark.width * (height / mark.height),
            height,
          });
        }
        const [x, y] = [dx / picture.width, dy / picture.height];
        onChange({
          ...(corner.x === 0
            ? { x: mark.x + x, width: mark.width - x }
            : { width: mark.width + x }),
          ...(corner.y === 0
            ? { y: mark.y + y, height: mark.height - y }
            : { height: mark.height + y }),
        });
      },
    });

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={`${markName(type)}${mark.type === "text" ? `: ${mark.text}` : ""}`}
        aria-pressed={isSelected}
        style={{ ...at(box), padding: 8, margin: -8, boxSizing: "content-box" }}
        onPointerDown={move}
        onKeyDown={(event) => event.key === "Enter" && onSelect()}
        className="group absolute cursor-move touch-none"
      >
        <span
          className={`block size-full rounded-sm outline-offset-4 outline-accent group-hover:outline-2 ${
            isSelected && !isLine ? "outline-2 outline-solid" : ""
          }`}
        />
      </div>
      {isSelected &&
        corners.map((corner) => (
          <span
            key={`${corner.x}${corner.y}`}
            style={{
              left: placed.x + placed.width * corner.x,
              top: placed.y + placed.height * corner.y,
            }}
            onPointerDown={(event) => resize(event, corner)}
            className={`absolute size-3.5 -translate-1/2 touch-none rounded-full border-2 border-accent bg-white shadow-sm ${corner.cursor}`}
          />
        ))}
    </>
  );
}

/** Frames what the zoom will show, on top of the whole picture. */
function ZoomHandle({
  zoom,
  centre,
  view,
  onChange,
}: {
  zoom: Zoom;
  centre: { x: number; y: number };
  view: Rect;
  onChange: (centre: { x: number; y: number }) => void;
}) {
  const half = 0.5 / zoom.scale;
  const x = clamp(centre.x, half, 1 - half);
  const y = clamp(centre.y, half, 1 - half);
  return (
    <div style={at(view)} className="absolute overflow-hidden rounded-sm">
      <div
        data-testid="zoom-handle"
        style={{
          left: `${(x - half) * 100}%`,
          top: `${(y - half) * 100}%`,
          width: `${half * 200}%`,
          height: `${half * 200}%`,
        }}
        onPointerDown={(event) =>
          startDrag(event, {
            onMove: (dx, dy) =>
              onChange({
                x: clamp(x + dx / view.width, half, 1 - half),
                y: clamp(y + dy / view.height, half, 1 - half),
              }),
          })
        }
        className="absolute cursor-grab touch-none rounded-lg border-[2.5px] border-accent shadow-[0_0_0_200rem_rgb(20_22_28/0.45)] active:cursor-grabbing"
      />
    </div>
  );
}

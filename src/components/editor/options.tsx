import {
  AppWindow,
  Circle,
  Columns2,
  Contrast,
  Droplet,
  Globe,
  Grid2x2,
  Monitor,
  MoveUpRight,
  PictureInPicture2,
  RectangleHorizontal,
  Square,
  SquareDashed,
  Type,
  UserRound,
  Highlighter,
  ListOrdered,
  Pencil,
  Slash,
} from "lucide-react";
import type { Option } from "@/components/ui/choices";
import { BLIMP } from "@/lib/blimp";
import { nanoid } from "nanoid";
import { wallpaperName } from "@/lib/backdrops";
import {
  type Aspect,
  type CameraEffects,
  type CameraFilter,
  type Edit,
  type EffectPart,
  type Layout,
  type MarkType,
  NO_EFFECTS,
  ROOM_BLURS,
} from "@/lib/edit";
import type { Range } from "@/lib/timeline";
import { hasEffects } from "@/render/camera-effects";
import { CAMERA_SHAPES, type CameraShape, shapeIconPath } from "@/render/shapes";

/** A person standing beside a screen, facing either way. */
function CutoutIcon({ side }: { side: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={side === "right" ? { transform: "scaleX(-1)" } : undefined}
    >
      <rect x="8" y="4" width="14" height="11" rx="2" />
      <circle cx="6" cy="11" r="2.6" fill="currentColor" stroke="none" />
      <path d="M1.5 21c0-3.2 2-5.6 4.5-5.6s4.5 2.4 4.5 5.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export const LAYOUTS: Option<Layout>[] = [
  { value: "both", label: "Bubble", icon: <PictureInPicture2 /> },
  { value: "split", label: "Side by side", icon: <Columns2 /> },
  { value: "screen", label: "Screen only", icon: <Monitor /> },
  { value: "camera", label: "Camera only", icon: <UserRound /> },
  { value: "cutout-left", label: "Cut-out left", icon: <CutoutIcon side="left" /> },
  { value: "cutout-right", label: "Cut-out right", icon: <CutoutIcon side="right" /> },
];
export const layoutName = (id: Layout) => LAYOUTS.find(({ value }) => value === id)!.label;

const SHAPE_NAMES: Record<CameraShape, string> = {
  circle: "Circle",
  rounded: "Rounded square",
  wide: "Wide",
  squircle: "Squircle",
  portrait: "Portrait",
  arch: "Arch",
  hexagon: "Hexagon",
  diamond: "Diamond",
  blob: "Blob, which gently moves",
  blimp: "Blimp",
};

/** Each shape drawn from the same outline the video uses, so the icon is what you get. */
function ShapeIcon({ shape }: { shape: CameraShape }) {
  if (shape === "circle") return <Circle />;
  if (shape === "rounded") return <Square />;
  if (shape === "wide") return <RectangleHorizontal />;
  const { d, extra } = shapeIconPath(shape);
  if (shape === "blimp") {
    return (
      <svg
        viewBox={BLIMP.viewBox}
        fill="none"
        stroke="currentColor"
        strokeWidth={4.5}
        strokeLinejoin="round"
      >
        <path d={d} />
        {extra?.map((path) => (
          <path key={path} d={path} fill="currentColor" stroke="none" />
        ))}
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export const SHAPES: Option<Edit["camera"]["shape"]>[] = CAMERA_SHAPES.map((shape) => ({
  value: shape,
  label: SHAPE_NAMES[shape],
  icon: <ShapeIcon shape={shape} />,
}));

export const WINDOWS: Option<Edit["frame"]["window"]>[] = [
  { value: "none", label: "No window", icon: <SquareDashed /> },
  { value: "app", label: "App window", icon: <AppWindow /> },
  { value: "browser", label: "Browser window", icon: <Globe /> },
];

/** The drawing tools, each with the key that picks it in the screenshot editor. */
export const MARKS: (Option<MarkType> & { key: string })[] = [
  { value: "arrow", label: "Arrow", icon: <MoveUpRight />, key: "a" },
  { value: "line", label: "Line", icon: <Slash />, key: "l" },
  { value: "box", label: "Box", icon: <Square />, key: "r" },
  { value: "ellipse", label: "Circle", icon: <Circle />, key: "o" },
  { value: "pen", label: "Pen", icon: <Pencil />, key: "p" },
  { value: "highlighter", label: "Highlight", icon: <Highlighter />, key: "h" },
  { value: "text", label: "Text", icon: <Type />, key: "t" },
  { value: "step", label: "Steps", icon: <ListOrdered />, key: "n" },
  { value: "blur", label: "Blur", icon: <Droplet />, key: "b" },
  { value: "pixelate", label: "Pixelate", icon: <Grid2x2 />, key: "x" },
  { value: "spotlight", label: "Spotlight", icon: <Contrast />, key: "s" },
];
/** These stay picked after each use, for scribbling or numbering several things in a row. */
export const STICKY_TOOLS: MarkType[] = ["pen", "highlighter", "step"];
export const markName = (type: MarkType) => MARKS.find(({ value }) => value === type)!.label;

export const ASPECT_NAMES: { value: Aspect; label: string; detail: string }[] = [
  { value: "auto", label: "Auto", detail: "fits the picture" },
  { value: "wide", label: "Wide", detail: "16:9" },
  { value: "vertical", label: "Vertical", detail: "9:16" },
  { value: "square", label: "Square", detail: "1:1" },
  { value: "classic", label: "Classic", detail: "4:3" },
  { value: "tall", label: "Tall", detail: "3:4" },
];

export const SPEEDS = [0.5, 1, 1.25, 1.5, 2, 4, 8].map((value) => ({ value, label: `${value}×` }));

export const FILTER_NAMES: Record<CameraFilter, string> = {
  none: "None",
  vivid: "Vivid",
  warm: "Warm",
  cool: "Cool",
  rosy: "Rosy",
  film: "Film",
  mono: "Mono",
  noir: "Noir",
};

/** A few words for the timeline, like "Blur · Warm". */
export function effectsName({ room, filter, light, soften }: CameraEffects) {
  const parts = [
    room.type === "blur" && "Blur",
    room.type === "wallpaper" && wallpaperName(room.id),
    room.type === "color" && "Plain room",
    filter !== "none" && FILTER_NAMES[filter],
    light > 0 && "Light",
    soften > 0 && "Touch-up",
  ].filter(Boolean);
  return parts.join(" · ") || "No effects";
}

/** Starts out unlike the rest of the video, so the change shows at once. */
export const newEffectPart = ({ camera }: Edit, place: Range): EffectPart => ({
  id: nanoid(8),
  ...place,
  effects: hasEffects(camera.effects)
    ? NO_EFFECTS
    : { ...NO_EFFECTS, room: { type: "blur", amount: ROOM_BLURS.strong } },
});

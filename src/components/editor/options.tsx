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
import type { Aspect, Edit, Layout, MarkType } from "@/lib/edit";

export const LAYOUTS: Option<Layout>[] = [
  { value: "both", label: "Bubble", icon: <PictureInPicture2 /> },
  { value: "split", label: "Side by side", icon: <Columns2 /> },
  { value: "screen", label: "Screen only", icon: <Monitor /> },
  { value: "camera", label: "Camera only", icon: <UserRound /> },
];
export const layoutName = (id: Layout) => LAYOUTS.find(({ value }) => value === id)!.label;

export const SHAPES: Option<Edit["camera"]["shape"]>[] = [
  { value: "circle", label: "Circle", icon: <Circle /> },
  { value: "rounded", label: "Rounded square", icon: <Square /> },
  { value: "wide", label: "Wide", icon: <RectangleHorizontal /> },
];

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

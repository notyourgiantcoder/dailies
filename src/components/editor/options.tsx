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

export const MARKS: Option<MarkType>[] = [
  { value: "arrow", label: "Arrow", icon: <MoveUpRight /> },
  { value: "box", label: "Rectangle", icon: <Square /> },
  { value: "ellipse", label: "Circle", icon: <Circle /> },
  { value: "text", label: "Text", icon: <Type /> },
  { value: "blur", label: "Blur", icon: <Droplet /> },
  { value: "pixelate", label: "Pixelate", icon: <Grid2x2 /> },
  { value: "spotlight", label: "Highlight", icon: <Contrast /> },
];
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

import {
  Circle,
  Columns2,
  Monitor,
  PictureInPicture2,
  RectangleHorizontal,
  Square,
  UserRound,
} from "lucide-react";
import type { Option } from "@/components/ui/choices";
import type { Edit } from "@/lib/recording";

export const LAYOUTS: Option<Edit["layout"]>[] = [
  { value: "both", label: "Bubble", icon: <PictureInPicture2 /> },
  { value: "split", label: "Side by side", icon: <Columns2 /> },
  { value: "screen", label: "Screen only", icon: <Monitor /> },
  { value: "camera", label: "Camera only", icon: <UserRound /> },
];

export const SHAPES: Option<Edit["camera"]["shape"]>[] = [
  { value: "circle", label: "Circle", icon: <Circle /> },
  { value: "rounded", label: "Rounded square", icon: <Square /> },
  { value: "wide", label: "Wide", icon: <RectangleHorizontal /> },
];

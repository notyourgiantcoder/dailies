import {
  AppWindow,
  AudioLines,
  EyeOff,
  Gauge,
  LayoutTemplate,
  type LucideIcon,
  PictureInPicture2,
  Scissors,
  Sparkles,
  ZoomIn,
} from "lucide-react";

const KIT: { icon: LucideIcon; name: string; detail: string }[] = [
  {
    icon: AppWindow,
    name: "Screen, window or tab.",
    detail: "Share only what you mean to, or skip it and film yourself.",
  },
  {
    icon: AudioLines,
    name: "Your voice, plus the tab's sound.",
    detail: "A small meter moves as you speak, so a muted mic shows up early.",
  },
  {
    icon: PictureInPicture2,
    name: "Controls that float.",
    detail: "Pause and stop from a small window above your other apps, in Chrome and Edge.",
  },
  {
    icon: LayoutTemplate,
    name: "Four layouts.",
    detail: "Bubble, side by side, just the screen or just you. Swap them after recording.",
  },
  {
    icon: ZoomIn,
    name: "Zoom in on the detail.",
    detail: "Click the timeline, then click the spot people should look at.",
  },
  {
    icon: Scissors,
    name: "Trim the awkward ends.",
    detail: "Drag either handle inwards. Drag it back if you went too far.",
  },
  {
    icon: Sparkles,
    name: "Nothing to export.",
    detail: "Edits reach the same link a moment after you make them.",
  },
  {
    icon: Gauge,
    name: "Watch at your own pace.",
    detail: "Up to double speed, with keys for play, skip, mute and full screen.",
  },
  {
    icon: EyeOff,
    name: "Unlisted by default.",
    detail: "Only people with the link can find it. Delete it and the link stops working.",
  },
];

/** The smaller features, for anyone still checking whether we have the one they need. */
export function Kit() {
  return (
    <ul className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
      {KIT.map(({ icon: Icon, name, detail }) => (
        <li key={name} className="flex gap-4 border-t border-line py-6">
          <Icon className="mt-0.5 size-6 shrink-0 text-accent" strokeWidth={1.75} />
          <p className="leading-relaxed text-soft">
            <strong className="font-semibold text-ink">{name}</strong> {detail}
          </p>
        </li>
      ))}
    </ul>
  );
}

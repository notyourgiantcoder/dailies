import {
  AppWindow,
  AudioLines,
  AudioWaveform,
  Camera,
  Captions,
  Clapperboard,
  Download,
  EyeOff,
  FileText,
  Image,
  type LucideIcon,
  PenTool,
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
    icon: Camera,
    name: "Screenshots too.",
    detail:
      "Snap a screen, window or area, then draw, highlight, blur and number the steps before you share it.",
  },
  {
    icon: Image,
    name: "Backgrounds with some life.",
    detail: "Two dozen wallpapers, any colour or gradient, or a picture of your own.",
  },
  {
    icon: Scissors,
    name: "Cut, trim, speed up.",
    detail: "Split anywhere and drop the slow bits. Drag an edge to bring them back.",
  },
  {
    icon: FileText,
    name: "Edit by script.",
    detail: "Every word is written out. Select a sentence and delete it, and the video follows.",
  },
  {
    icon: AudioWaveform,
    name: "Silences and ums, gone.",
    detail: "One click takes out the pauses, the dead air at each end, and the filler words.",
  },
  {
    icon: Captions,
    name: "Subtitles.",
    detail: "Written from what you said, in four styles, with each word lit as it's spoken.",
  },
  {
    icon: Sparkles,
    name: "Notes that write themselves.",
    detail: "A title, a summary, chapters and a transcript appear after each recording.",
  },
  {
    icon: ZoomIn,
    name: "Zoom in on the detail.",
    detail: "Click the timeline, then drag a frame around what people should look at.",
  },
  {
    icon: Clapperboard,
    name: "Layouts.",
    detail: "Fill the frame with your face for a moment, then go back to the screen.",
  },
  {
    icon: PenTool,
    name: "Point and hide.",
    detail: "Arrows, shapes, words and highlights, plus blur for what isn't for everyone.",
  },
  {
    icon: Download,
    name: "MP4 and GIF.",
    detail: "The link never needs an export, but the file is there when you do.",
  },
  {
    icon: AudioLines,
    name: "Your voice, plus the tab's sound.",
    detail: "A small meter moves as you speak, so a muted mic shows up early.",
  },
  {
    icon: PictureInPicture2,
    name: "Controls that float.",
    detail: "Pause and stop from above your other apps, in Chrome, Edge or the desktop app.",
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

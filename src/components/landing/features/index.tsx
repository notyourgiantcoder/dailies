"use client";

import {
  AppWindow,
  ArrowRight,
  Bell,
  Captions,
  Clapperboard,
  Cloud,
  Code2,
  Crop,
  Database,
  Download,
  EyeOff,
  FileText,
  Film,
  Focus,
  Gauge,
  Highlighter,
  History,
  ImagePlay,
  Layers,
  Link2,
  ListOrdered,
  Lock,
  type LucideIcon,
  MessageCircle,
  Mic,
  Minus,
  Monitor,
  MousePointer2,
  Palette,
  Pause,
  PenLine,
  Plus,
  RotateCcw,
  ScrollText,
  Scissors,
  ScreenShare,
  Shapes,
  SmilePlus,
  Sparkles,
  Square,
  SquareDashed,
  StickyNote,
  Timer,
  Trash2,
  Undo2,
  UserPlus,
  UserRound,
  Users,
  Video,
  Wand2,
  ZoomIn,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { Airship } from "@/components/ui/mark";
import { BLIMP } from "@/lib/blimp";
import { BACKDROPS, type BackdropId, backdropStyle } from "@/lib/backdrops";
import { paintWallpaper } from "@/render/wallpapers";
import { Heading } from "./heading";
import {
  type HeroProps,
  ISLAND,
  MARKS,
  PLACES,
  RecordHero,
  SCRIPT_ACTIONS,
  ScreenshotHero,
  ScriptHero,
  ShareHero,
  StudioHero,
  TOOLS,
} from "./heroes";
import {
  MiniBackdrops,
  MiniBlur,
  MiniComments,
  MiniExport,
  MiniFrame,
  MiniLayouts,
  MiniLink,
  MiniNotes,
  MiniRescue,
  MiniSilences,
  MiniSources,
  MiniSteps,
  MiniSlack,
  MiniSubtitles,
  MiniZoom,
} from "./minis";
import {
  ChatLine,
  Clock,
  Dashboard,
  Face,
  Mock,
  Play,
  Pointer,
  TitleBar,
  useInView,
  Wallpaper,
} from "./mocks";
import { TryTab } from "./try-tab";
import "./features.css";

/** Everything from the features down to the desktop app: tabs, highlights, the after-life of a link, the edge tab to try, looks and storage. */
export function FeatureSections() {
  return (
    <div className="fx">
      <Modes />
      <Highlights />
      <AfterSending />
      <TryIt />
      <Looks />
      <YourStorage />
    </div>
  );
}

/** "Do this › press that › pick the other": how you get to a feature. */
function Path({ steps }: { steps: ReactNode[] }) {
  return (
    <p className="fx-path">
      {steps.map((step, index) => (
        <span key={index} className="contents">
          {index > 0 && <span className="fx-path-sep">›</span>}
          {step}
        </span>
      ))}
    </p>
  );
}
const Key = ({ children }: { children: ReactNode }) => <kbd className="fx-key">{children}</kbd>;
function Chip({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="fx-chip">
      <span>
        <Icon />
      </span>
      {children}
    </span>
  );
}

/** Steps through a list on a timer while it's on screen and nobody is pointing at it. */
function useCycle(count: number, ms: number, isRunning: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!isRunning || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), ms);
    return () => clearInterval(timer);
  }, [count, ms, isRunning]);
  return [Math.min(index, count - 1), setIndex] as const;
}

function useSeen<T extends Element>() {
  const [node, setNode] = useState<T | null>(null);
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    if (!node) return;
    const watcher = new IntersectionObserver(([entry]) => setIsSeen(entry.isIntersecting), {
      threshold: 0.25,
    });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [node]);
  return [setNode, isSeen] as const;
}

/* ---- The tabs: one per thing you do in Blimp, like Luma's rings. ---- */

type Mode = {
  name: string;
  icon: LucideIcon;
  key: string;
  cue: string;
  hero: (props: HeroProps) => ReactNode;
  items: { name: string; detail: string }[];
  cards: { title: string; body: string; demo: ReactNode }[];
  also: { icon: LucideIcon; name: string }[];
};

const MODES: Mode[] = [
  {
    name: "Record",
    icon: Video,
    key: "Instant",
    cue: "While you record",
    hero: RecordHero,
    items: ISLAND.map(({ name }) => ({
      name,
      detail: {
        Pause: "Stop for a moment, then carry on.",
        Stop: "Done. The link is ready to paste.",
        "Start again": "Throw this take away and count in again.",
        Delete: "Bin the take, link and all.",
        "Copy link": "Paste it while you're still talking.",
        Focus: "Blur everything but the window you're in.",
      }[name]!,
    })),
    cards: [
      {
        title: "The link comes first",
        body: "It exists before you say a word, and the video uploads while you talk.",
        demo: <MiniLink />,
      },
      {
        title: "Rescued after a crash",
        body: "A copy is kept as you go. Open Blimp again and finish the upload.",
        demo: <MiniRescue />,
      },
      {
        title: "Screen, camera and sound",
        body: "A display, one window or an area you drag out. Or just your face.",
        demo: <MiniSources />,
      },
    ],
    also: [
      { icon: Monitor, name: "Whole screen" },
      { icon: AppWindow, name: "One window" },
      { icon: SquareDashed, name: "An area" },
      { icon: UserRound, name: "Camera only" },
      { icon: Mic, name: "Mic and computer sound" },
      { icon: Timer, name: "Countdown" },
      { icon: ScrollText, name: "Teleprompter" },
      { icon: Sparkles, name: "Camera effects, live" },
    ],
  },
  {
    name: "Studio",
    icon: Clapperboard,
    key: "Studio",
    cue: "After you stop, or after you share",
    hero: StudioHero,
    items: TOOLS.map(({ name }) => ({
      name,
      detail: {
        Style: "Wallpaper, padding, corners and a shadow.",
        Zoom: "Lean in on the number that matters.",
        Layout: "Screen and face side by side, for a moment or the whole take.",
        Camera: "Move it, resize it, change its shape.",
        Subtitles: "Written from what you said, each word lit as it's spoken.",
        Cut: "Split, drop the slow bit, drag it back if you miss it.",
      }[name]!,
    })),
    cards: [
      {
        title: "Backgrounds with some life",
        body: "Two dozen wallpapers, any colour or gradient, or a picture of your own.",
        demo: <MiniBackdrops />,
      },
      {
        title: "Zoom in on the detail",
        body: "Click the timeline, then drag a frame around what people should look at.",
        demo: <MiniZoom />,
      },
      {
        title: "Layouts that change",
        body: "Screen and camera, side by side, or just you. Switch for one moment.",
        demo: <MiniLayouts />,
      },
    ],
    also: [
      { icon: Sparkles, name: "Camera effects" },
      { icon: Crop, name: "Crop to any shape" },
      { icon: Shapes, name: "Camera shapes" },
      { icon: AppWindow, name: "Window frames" },
      { icon: Gauge, name: "Speed up" },
      { icon: PenLine, name: "Draw on the video" },
      { icon: EyeOff, name: "Blur and pixelate" },
      { icon: Undo2, name: "Undo anything" },
    ],
  },
  {
    name: "Script",
    icon: FileText,
    key: "Script",
    cue: "With every recording",
    hero: ScriptHero,
    items: SCRIPT_ACTIONS.map(({ name }) => ({
      name,
      detail: {
        "Delete a sentence": "Select it, press Delete, and it's cut from the video.",
        "Take out the ums": "Filler words gone in one click.",
        "Trim the pauses": "Silences and dead air at each end, gone.",
        "Jump to a word": "Click any word to play from there.",
      }[name]!,
    })),
    cards: [
      {
        title: "Silences and ums, gone",
        body: "One click takes out the pauses, the dead air and the filler words.",
        demo: <MiniSilences />,
      },
      {
        title: "Subtitles, four ways",
        body: "Clean, boxed, highlighted or bold, with each word lit as it's spoken.",
        demo: <MiniSubtitles />,
      },
      {
        title: "Notes that write themselves",
        body: "A better title, a summary, chapters and a transcript after each take.",
        demo: <MiniNotes />,
      },
    ],
    also: [
      { icon: FileText, name: "Transcript" },
      { icon: ListOrdered, name: "Chapters" },
      { icon: Sparkles, name: "Summary" },
      { icon: Wand2, name: "Better title" },
      { icon: Scissors, name: "Split" },
      { icon: Captions, name: "Subtitles on top" },
      { icon: Undo2, name: "Bring cuts back" },
      { icon: Download, name: "Burned into exports" },
    ],
  },
  {
    name: "Screenshot",
    icon: ImagePlay,
    key: "Snap",
    cue: "After you snap",
    hero: ScreenshotHero,
    items: MARKS.map(({ name }) => ({
      name,
      detail: {
        Arrow: "Point at it, curved or straight.",
        Box: "Frame the part that matters.",
        Text: "Say what to do, right on the picture.",
        Steps: "Number the clicks, one, two, three.",
        Spotlight: "Dim everything but one spot.",
        Blur: "Hide the private bits. Shared copies stay blurred.",
      }[name]!,
    })),
    cards: [
      {
        title: "Blur what's private",
        body: "People you share with get only the flattened picture, so blurred stays blurred.",
        demo: <MiniBlur />,
      },
      {
        title: "Number the steps",
        body: "Click, click, click. Each step gets the next number.",
        demo: <MiniSteps />,
      },
      {
        title: "Backgrounds too",
        body: "The same wallpapers, padding and shadows as your videos.",
        demo: <MiniFrame />,
      },
    ],
    also: [
      { icon: Monitor, name: "Screen" },
      { icon: AppWindow, name: "Window" },
      { icon: SquareDashed, name: "Area" },
      { icon: PenLine, name: "Pen" },
      { icon: Highlighter, name: "Highlighter" },
      { icon: Shapes, name: "Circles and lines" },
      { icon: EyeOff, name: "Pixelate" },
      { icon: Link2, name: "Share as a link" },
    ],
  },
  {
    name: "Share",
    icon: Link2,
    key: "Share",
    cue: "The moment you stop",
    hero: ShareHero,
    items: PLACES.map(({ name }) => ({
      name,
      detail: {
        "Copy link": "On your clipboard before you've let go of Stop.",
        Slack: "Unfolds into a picture of the video in Slack and other chats.",
        Email: "A link that plays in any browser. No sign-up to watch.",
        Embed: "Drop the player into your docs or site.",
        MP4: "Made on your own computer, when you need the file.",
        GIF: "A short loop for a chat or a pull request.",
      }[name]!,
    })),
    cards: [
      {
        title: "Unfolds in Slack",
        body: "Paste the link and a picture of the video shows up, ready to play.",
        demo: <MiniSlack />,
      },
      {
        title: "Comments at the second",
        body: "Viewers comment or react without an account, and you see it seconds later.",
        demo: <MiniComments />,
      },
      {
        title: "MP4 or GIF",
        body: "Export on your computer with every cut, zoom and subtitle in.",
        demo: <MiniExport />,
      },
    ],
    also: [
      { icon: Users, name: "Team library" },
      { icon: SmilePlus, name: "Reactions" },
      { icon: Code2, name: "Embed" },
      { icon: Film, name: "MP4, GIF and PNG" },
      { icon: Lock, name: "Private links" },
      { icon: UserPlus, name: "Invite people" },
      { icon: EyeOff, name: "Hidden from search" },
      { icon: Trash2, name: "Delete ends the link" },
    ],
  },
];

function Modes() {
  const [tab, setTab] = useState(0);
  const mode = MODES[tab];
  const [watch, isSeen] = useSeen<HTMLDivElement>();
  const [isHeld, setIsHeld] = useState(false);
  const [active, setActive] = useCycle(
    mode.items.length,
    // The script needs time to strike words out and close up around them.
    mode.name === "Script" ? 2900 : 1900,
    isSeen && !isHeld,
  );
  const item = mode.items[active];
  const Hero = mode.hero;

  function pick(index: number) {
    setTab(index);
    setActive(0);
  }

  return (
    <section className="fx-section">
      <Heading
        id="features"
        eyebrow="Features"
        title="A tool for every take."
        quiet="It knows what you're making."
      />

      <div role="tablist" aria-label="Features" className="fx-tabs">
        {MODES.map(({ name, icon: Icon }, index) => (
          <button
            key={name}
            role="tab"
            type="button"
            aria-selected={index === tab}
            onClick={() => pick(index)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={mode.name} className="fx-modes" key={mode.name}>
        <div
          ref={watch}
          className="fx-hero-card"
          onPointerEnter={() => setIsHeld(true)}
          onPointerLeave={() => setIsHeld(false)}
        >
          <div className="fx-cue">
            <span className="fx-cue-key">
              <mode.icon />
              <small>{mode.key}</small>
            </span>
            <p>{mode.cue}</p>
          </div>
          <Play className="fx-hero-stage">
            <Hero active={active} onAim={setActive} />
          </Play>
          <p className="fx-hero-caption" aria-live="polite">
            <b>{item.name}</b> {item.detail}
          </p>
        </div>
        <div className="fx-side">
          {mode.cards.map((card, index) => (
            <article
              key={card.title}
              className="fx-side-card"
              style={{ "--i": index } as CSSProperties}
            >
              <Play className="fx-side-demo">{card.demo}</Play>
              <div>
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <p className="fx-also-label">Also in {mode.name}</p>
      <ul className="fx-also" key={`also-${mode.name}`}>
        {mode.also.map(({ icon: Icon, name }, index) => (
          <li key={name} style={{ "--i": index } as CSSProperties}>
            <Icon />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---- Highlights: the things worth showing someone. ---- */

function Highlights() {
  return (
    <section className="fx-section">
      <Heading eyebrow="Highlights" title="The parts you'll" quiet="want to show someone." />
      <div className="fx-rows">
        <Row
          tone="sky"
          badge={<Chip icon={ScrollText}>Teleprompter</Chip>}
          title={["Read every word.", "Nobody can tell."]}
          points={[
            "Paste your script and it rolls at the speed you pick",
            "It sits by the camera, so your eyes stay up",
            "On Windows, it's on your screen but not in the video",
          ]}
          path={[
            "Open Blimp",
            <Chip key="c" icon={StickyNote}>
              Notes
            </Chip>,
            "Start",
          ]}
          scene={<PromptScene />}
        />
        <Row
          flip
          tone="lime"
          badge={<Chip icon={Focus}>Focus</Chip>}
          title={["Everything else", "steps back."]}
          points={[
            "Every window blurs except the one you're talking about",
            "It's blurred in the video too, not just on your screen",
            "On Windows, hold Win + Shift and click any window",
          ]}
          path={[
            "While recording",
            <Key key="k">Win ⇧ click</Key>,
            <Chip key="c" icon={Focus}>
              Focus
            </Chip>,
          ]}
          scene={<FocusScene />}
        />
        <Row
          tone="sky"
          badge={<Chip icon={Link2}>Instant link</Chip>}
          title={["Stop talking.", "The link's already there."]}
          points={[
            "The link exists before you say a word",
            "The video uploads while you're still recording",
            "Paste it anywhere. It plays the moment you stop",
          ]}
          path={[
            "Pick Instant",
            "Record",
            <Chip key="c" icon={Link2}>
              Copy link
            </Chip>,
          ]}
          scene={<LinkScene />}
        />
        <Row
          flip
          tone="dusk"
          badge={<Chip icon={MousePointer2}>Edge tab</Chip>}
          title={["Out of the way.", "One reach away."]}
          points={[
            "A small tab on the edge shows the red dot and the time",
            "Bring the pointer near and it pinches open into buttons",
            "Drag it anywhere and it flies as Blimp's airship",
          ]}
          path={[
            "Record",
            "Pointer to the edge",
            <Chip key="c" icon={MousePointer2}>
              Edge tab
            </Chip>,
          ]}
          scene={<EdgeScene />}
        />
        <Row
          tone="peach"
          badge={<Chip icon={History}>Rescue</Chip>}
          title={["Lose the app.", "Keep the take."]}
          points={[
            "A copy is saved on your computer as you record",
            "Open Blimp again and it offers the take back",
            "The upload carries on from where it stopped",
          ]}
          path={[
            "Open Blimp",
            <Chip key="c" icon={History}>
              Finish upload
            </Chip>,
          ]}
          scene={<RescueScene />}
        />
      </div>
    </section>
  );
}

function Row({
  flip = false,
  tone,
  badge,
  title,
  points,
  path,
  scene,
}: {
  flip?: boolean;
  tone: "lime" | "sky" | "dusk" | "peach";
  badge: ReactNode;
  title: [string, string];
  points: string[];
  path: ReactNode[];
  scene: ReactNode;
}) {
  return (
    <article className="fx-row" data-flip={flip || undefined}>
      <div className="fx-row-copy">
        {badge}
        <h3>
          {title[0]}
          <br />
          {title[1]}
        </h3>
        <ul>
          {points.map((point) => (
            <li key={point}>
              <span className="fx-tick" />
              {point}
            </li>
          ))}
        </ul>
        <Path steps={path} />
      </div>
      <Play className={`fx-row-scene is-${tone}`}>{scene}</Play>
    </article>
  );
}

function Desktop({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`fx-desktop ${className}`}>
      <Wallpaper />
      <div className="fx-menubar" aria-hidden>
        <span className="fx-menubar-apps">
          <b>Ledgerly</b>
          <span>File</span>
          <span>Edit</span>
          <span>View</span>
          <span>Window</span>
        </span>
        <span className="fx-menubar-right">
          <i className="fx-menubar-rec" />
          <span>Tue 9:41</span>
        </span>
      </div>
      {children}
    </div>
  );
}

const SCRIPT_LINES = [
  "Hi everyone, here's the quarter in one minute.",
  "Revenue closed at eighty-four thousand,",
  "up twelve percent on last month.",
  "November is where it jumped.",
  "Three annual upgrades landed that week.",
  "Next, here's what we do in January.",
];

/** The teleprompter over your screen, and beside it the same moment in the video, without it. */
function PromptScene() {
  return (
    <Desktop className="fx-prompt-scene">
      <div className="fx-win fx-prompt-dash">
        <TitleBar title="Ledgerly — Revenue" />
        <Mock>
          <Dashboard />
        </Mock>
      </div>
      <Face who="maya" className="fx-prompt-face" />
      <div className="fx-prompt">
        <span className="fx-prompt-bar">
          <b>
            <Square /> Stop
          </b>
          <em>
            <Minus /> 2.5s <Plus />
          </em>
        </span>
        <span className="fx-prompt-page">
          <span>
            {SCRIPT_LINES.map((line) => (
              <i key={line}>{line}</i>
            ))}
          </span>
        </span>
        <small>Only you see this</small>
      </div>
      <figure className="fx-prompt-video">
        <span>
          <Wallpaper />
          <span className="fx-prompt-video-win">
            <Mock>
              <Dashboard />
            </Mock>
          </span>
          <Face who="maya" className="fx-prompt-video-face" />
        </span>
        <figcaption>What they see</figcaption>
      </figure>
    </Desktop>
  );
}

function FocusScene() {
  return (
    <Desktop className="fx-focus-scene">
      <div className="fx-win fx-win-mail" data-win="mail">
        <TitleBar title="Inbox" />
        <div className="fx-mail">
          {["Brightline: contract signed", "Weekly numbers", "Design review moved", "Lunch?"].map(
            (subject, index) => (
              <div key={subject} className={index === 0 ? "is-on" : ""}>
                <b>{["Ana Ruiz", "Finance", "Leo Park", "Sam"][index]}</b>
                <span>{subject}</span>
              </div>
            ),
          )}
        </div>
      </div>
      <div className="fx-win fx-win-dash" data-win="dash">
        <TitleBar title="Ledgerly — Revenue" />
        <Mock>
          <Dashboard />
        </Mock>
      </div>
      <div className="fx-win fx-win-chat" data-win="chat">
        <TitleBar title="# revenue" />
        <div className="fx-chat">
          <ChatLine name="Leo Park" time="9:32" tone="b">
            Can someone walk me through November?
          </ChatLine>
          <ChatLine name="Ana Ruiz" time="9:34" tone="c">
            Maya&apos;s recording it now.
          </ChatLine>
          <ChatLine name="Leo Park" time="9:36" tone="b">
            Perfect. Send me the link?
          </ChatLine>
        </div>
      </div>
      <Face who="maya" className="fx-focus-face" />
      <Pointer className="fx-focus-pointer" />
      <span className="fx-edge-docked">
        <i />
        <Clock />
      </span>
    </Desktop>
  );
}

function LinkScene() {
  return (
    <div className="fx-link-scene">
      <div className="fx-win fx-link-chat">
        <TitleBar title="# design-review" />
        <div className="fx-chat">
          <ChatLine name="Leo Park" time="10:02" tone="b">
            Can you show me how the new revenue page works?
          </ChatLine>
          <ChatLine name="Maya Chen" time="10:03" tone="a">
            <span className="fx-link-text">getblimp.vercel.app/v/q4-review</span>
            <span className="fx-link-card">
              <span className="fx-link-thumb">
                <Mock>
                  <Dashboard />
                </Mock>
                <span className="fx-share-play" />
              </span>
              <span className="fx-link-meta">
                <b>Q4 revenue walkthrough</b>
                <span className="fx-link-status">
                  <span className="is-up">
                    <i /> Recording · uploading as she talks
                  </span>
                  <span className="is-ready">
                    <i /> Ready to watch · 2:41
                  </span>
                </span>
              </span>
            </span>
          </ChatLine>
          <div className="fx-link-answer">
            <div className="fx-link-typing">
              <span className="fx-mini-avatar is-b">L</span>
              <i />
              <i />
              <i />
            </div>
            <div className="fx-link-reply">
              <ChatLine name="Leo Park" time="10:06" tone="b">
                Just watched it. That makes sense now, thank you!
              </ChatLine>
            </div>
          </div>
        </div>
      </div>
      <div className="fx-link-recbar">
        <Face who="maya" className="fx-link-face" />
        <span className="fx-link-rec">
          <i /> <Clock from={46} />
        </span>
        <span className="fx-link-copied">
          <Link2 /> Link copied
        </span>
      </div>
    </div>
  );
}

const EDGE_BUTTONS = [
  { icon: Pause, name: "Pause" },
  { icon: null, name: "Stop and save" },
  { icon: RotateCcw, name: "Start this take again" },
  { icon: Link2, name: "Copy link" },
  { icon: Focus, name: "Focus" },
];

type EdgeStep = {
  ms: number;
  tab: "closed" | "open" | "gone";
  side: "left" | "right";
  /** Where the pointer's tip is, in em, on a desktop 44.2em by 27em. */
  x: number;
  y: number;
  /** The button under the pointer. */
  aim?: number;
  /** Which way the airship faces while it's carried. */
  face?: 1 | -1;
};
const EDGE_STEPS: EdgeStep[] = [
  { ms: 1300, tab: "closed", side: "right", x: 25, y: 20 },
  { ms: 700, tab: "closed", side: "right", x: 42.2, y: 14 },
  { ms: 900, tab: "open", side: "right", x: 42, y: 10.6, aim: 0 },
  { ms: 1000, tab: "open", side: "right", x: 42, y: 17.8, aim: 3 },
  { ms: 1000, tab: "open", side: "right", x: 42, y: 20.2, aim: 4 },
  { ms: 650, tab: "closed", side: "right", x: 42.6, y: 13.8 },
  { ms: 350, tab: "gone", side: "right", x: 40, y: 13.4, face: 1 },
  { ms: 1000, tab: "gone", side: "right", x: 21, y: 8, face: 1 },
  { ms: 900, tab: "gone", side: "left", x: 3.6, y: 13.5, face: 1 },
  { ms: 700, tab: "closed", side: "left", x: 2, y: 13.8 },
  { ms: 1200, tab: "open", side: "left", x: 2.4, y: 13, aim: 1 },
  { ms: 600, tab: "closed", side: "left", x: 1.6, y: 13.8 },
  { ms: 350, tab: "gone", side: "left", x: 4.2, y: 13.4, face: -1 },
  { ms: 1000, tab: "gone", side: "left", x: 24, y: 8.6, face: -1 },
  { ms: 900, tab: "gone", side: "right", x: 40.4, y: 13.5, face: -1 },
  { ms: 900, tab: "closed", side: "right", x: 41.6, y: 14 },
];

/** Walks through the steps while it's on screen, each for as long as it says. */
function useSteps(steps: { ms: number }[], isRunning: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!isRunning || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(
      () => setIndex((current) => (current + 1) % steps.length),
      steps[index].ms,
    );
    return () => clearTimeout(timer);
  }, [steps, index, isRunning]);
  return index;
}

function EdgeScene() {
  const [scene, isInView] = useInView<HTMLDivElement>();
  const step = EDGE_STEPS[useSteps(EDGE_STEPS, isInView)];
  return (
    <div className="fx-laptop" ref={scene}>
      <div className="fx-laptop-lid">
        <Desktop className="fx-edge-scene">
          <div className="fx-win fx-win-dash fx-edge-dash">
            <TitleBar title="Ledgerly — Revenue" />
            <Mock>
              <Dashboard />
            </Mock>
          </div>
          <div
            className="fx-edge-tab"
            data-tab={step.tab}
            data-side={step.side}
            style={{ "--aim": step.aim ?? 0 } as CSSProperties}
            aria-hidden
          >
            <span className="fx-edge-tab-head">
              <i />
              <Clock />
            </span>
            <span className="fx-edge-tab-items">
              <u data-shown={step.aim !== undefined || undefined} />
              {EDGE_BUTTONS.map(({ icon: Icon, name }, index) => (
                <b key={name} style={{ "--i": index } as CSSProperties}>
                  {Icon ? <Icon /> : <s />}
                </b>
              ))}
            </span>
            {step.aim !== undefined && (
              <span key={step.aim} className="fx-edge-hint">
                {EDGE_BUTTONS[step.aim].name}
              </span>
            )}
          </div>
          <span
            className="fx-edge-cursor"
            style={{ transform: `translate(${step.x}em, ${step.y}em)` }}
            aria-hidden
          >
            <span
              className="fx-edge-ship"
              data-shown={step.tab === "gone" || undefined}
              style={{ "--face": step.face ?? 1 } as CSSProperties}
            >
              <Airship />
            </span>
            <Pointer />
          </span>
        </Desktop>
      </div>
      <div className="fx-laptop-base" />
    </div>
  );
}

function RescueScene() {
  return (
    <Desktop className="fx-rescue-scene">
      <div className="fx-win fx-rescue-app">
        <TitleBar title="Blimp" />
        <div className="fx-rescue-body">
          <span className="fx-rescue-icon">
            <History />
          </span>
          <b>Your last take is safe</b>
          <p>
            Blimp closed while you were recording. Everything up to 3:18 was kept on this computer.
          </p>
          <div className="fx-rescue-file">
            <span className="fx-rescue-thumb">
              <Mock>
                <Dashboard />
              </Mock>
            </span>
            <span>
              <b>Recording from 14:02</b>
              <small>3:18 · 212 MB</small>
            </span>
          </div>
          <div className="fx-rescue-progress">
            <span>
              <i />
            </span>
            <small>
              <span className="is-up">Uploading the rest…</span>
              <span className="is-done">Uploaded. The link works.</span>
            </small>
          </div>
          <div className="fx-rescue-actions">
            <span>Delete</span>
            <span className="is-main">Finish upload</span>
          </div>
        </div>
      </div>
    </Desktop>
  );
}

/* ---- After sending: four cards of changes that reach a link already sent. ---- */

function AfterSending() {
  return (
    <section className="fx-section">
      <Heading
        eyebrow="After you send it"
        title="Sent isn't finished."
        quiet="The same link plays every change."
      />
      <div className="fx-grid">
        <GridCard
          title="Swap the background"
          body="Wallpaper, colour or a picture of your own, after people have the link."
          path={[
            "Open the video",
            "Studio",
            <Chip key="c" icon={Palette}>
              Style
            </Chip>,
          ]}
        >
          <div className="fx-after-bg">
            <div className="fx-after-player">
              <Mock>
                <Dashboard />
              </Mock>
              <Face who="maya" className="fx-after-face" />
            </div>
          </div>
        </GridCard>
        <GridCard
          title="Cut the slow bit"
          body="Split, drop it, and anyone who opens the link sees the shorter take."
          path={[
            "Open the video",
            "Timeline",
            <Chip key="c" icon={Scissors}>
              Cut
            </Chip>,
          ]}
        >
          <div className="fx-after-cut">
            <div className="fx-after-cut-player">
              <Mock>
                <Dashboard />
              </Mock>
              <Face who="theo" className="fx-after-cut-face" />
              <span className="fx-share-play" />
            </div>
            <div className="fx-after-cut-track">
              <span className="is-a" />
              <span className="is-b">
                <Scissors />
              </span>
              <span className="is-c" />
            </div>
            <div className="fx-after-cut-time">
              <span className="is-old">3:12</span>
              <ArrowRight />
              <span className="is-new">2:41</span>
            </div>
          </div>
        </GridCard>
        <GridCard
          title="Move the camera"
          body="Drag the bubble off the number you're pointing at, or make it bigger."
          path={[
            "Open the video",
            "Studio",
            <Chip key="c" icon={UserRound}>
              Camera
            </Chip>,
          ]}
        >
          <div className="fx-after-move">
            <Mock>
              <Dashboard />
            </Mock>
            <Face who="theo" className="fx-after-move-face" />
            <Pointer className="fx-after-move-pointer" />
          </div>
        </GridCard>
        <GridCard
          title="Add subtitles"
          body="Written from what you said. Switch them on and the shared video has them."
          path={[
            "Open the video",
            "Studio",
            <Chip key="c" icon={Captions}>
              Subtitles
            </Chip>,
          ]}
        >
          <div className="fx-after-subs">
            <Face who="theoWide" className="fx-after-subs-face" />
            <span className="fx-after-subs-line">
              <b>November</b> <b>is</b> <b>where</b> <b>it</b> <b>jumped</b>
            </span>
          </div>
        </GridCard>
      </div>

      <p className="fx-also-label">And everything else in Blimp</p>
      <ul className="fx-also is-wide">
        {[
          { icon: ScreenShare, name: "Screen, window or area" },
          { icon: Users, name: "Team libraries" },
          { icon: MessageCircle, name: "Comments on a moment" },
          { icon: SmilePlus, name: "Reactions" },
          { icon: Sparkles, name: "AI title and summary" },
          { icon: FileText, name: "Edit by script" },
          { icon: ZoomIn, name: "Zooms" },
          { icon: Layers, name: "Layouts per moment" },
          { icon: Code2, name: "Embeds" },
          { icon: Download, name: "MP4 and GIF export" },
          { icon: Database, name: "Your own bucket" },
          { icon: Bell, name: "Slack previews" },
          { icon: ScrollText, name: "Teleprompter" },
          { icon: Lock, name: "Private links" },
          { icon: Wand2, name: "Effects for one part" },
          { icon: ImagePlay, name: "Screenshots" },
        ].map(({ icon: Icon, name }) => (
          <li key={name}>
            <Icon />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}

function GridCard({
  title,
  body,
  path,
  children,
}: {
  title: string;
  body: string;
  path: ReactNode[];
  children: ReactNode;
}) {
  return (
    <article className="fx-grid-card">
      <Play className="fx-grid-visual">{children}</Play>
      <h3>{title}</h3>
      <p>{body}</p>
      <Path steps={path} />
    </article>
  );
}

/* ---- The edge tab itself, on a strip of desktop to try it on. ---- */

function TryIt() {
  return (
    <section className="fx-section is-full">
      <Heading eyebrow="Try it" title="Your whole recorder," quiet="in one small tab.">
        This is the desktop app&apos;s real edge tab. Reach for it, press the buttons, or drag it
        across and let go.
      </Heading>
      <TryTab />
    </section>
  );
}

/* ---- Looks: layouts, backgrounds and camera shapes, to try. ---- */

const LAYOUTS = [
  { id: "both", name: "Both" },
  { id: "split", name: "Split" },
  { id: "screen", name: "Screen" },
  { id: "camera", name: "Camera" },
  { id: "cutout-left", name: "Cut-out left" },
  { id: "cutout-right", name: "Cut-out right" },
];
const LOOK_BACKDROPS: BackdropId[] = ["lime", "pool", "butter", "flamingo", "blackout"];
const SHAPES = ["circle", "squircle", "arch", "hexagon", "blimp"] as const;

function Looks() {
  const [backdrop, setBackdrop] = useState<BackdropId>("lime");
  const [shape, setShape] = useState<(typeof SHAPES)[number]>("circle");
  return (
    <section className="fx-section">
      <Heading
        eyebrow="Looks"
        title={
          <>
            Make it <span className="fx-quiet-inline">yours.</span>
          </>
        }
        quiet=""
      >
        Pick a layout, a background and a camera shape. The video changes the moment you do, even
        after you&apos;ve shared it.
      </Heading>
      <div className="fx-looks">
        <div className="fx-looks-card is-wide">
          <div className="fx-layouts">
            {LAYOUTS.map(({ id, name }) => (
              <figure key={id}>
                <div className={`fx-layout is-${id}`}>
                  <span className="fx-layout-screen">
                    <Mock>
                      <Dashboard />
                    </Mock>
                  </span>
                  {id.startsWith("cutout") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src="/demo/cutout-maya.webp"
                      alt=""
                      loading="lazy"
                      className="fx-layout-cutout"
                    />
                  ) : (
                    <Face who="maya" still className="fx-layout-face" />
                  )}
                </div>
                <figcaption>{name}</figcaption>
              </figure>
            ))}
          </div>
          <h3>Six layouts</h3>
          <p>Screen and face, side by side, either alone, or you cut out beside the screen.</p>
        </div>
        <div className="fx-looks-card">
          <div className="fx-looks-stage set" style={backdropStyle(backdrop)}>
            <div className="fx-looks-window">
              <TitleBar />
              <Mock>
                <Dashboard />
              </Mock>
            </div>
          </div>
          <div className="fx-pills" role="radiogroup" aria-label="Background">
            {LOOK_BACKDROPS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={id === backdrop}
                onClick={() => setBackdrop(id)}
              >
                <i style={{ background: BACKDROPS[id].wall }} />
                {BACKDROPS[id].name}
              </button>
            ))}
          </div>
          <h3>Two dozen backgrounds</h3>
          <p>Colours, gradients and painted wallpapers, or a picture of your own.</p>
        </div>
        <div className="fx-looks-card">
          <div className="fx-looks-stage is-shapes">
            <span className="fx-shape-lift">
              {shape === "blimp" && (
                <svg viewBox="0.2 0.2 56.4 43.1" className="fx-shape-fins" aria-hidden>
                  <path d={BLIMP.fins} />
                  <rect {...BLIMP.gondola} />
                </svg>
              )}
              <Face who="maya" className={`fx-shape is-${shape}`} />
            </span>
          </div>
          <div className="fx-pills" role="radiogroup" aria-label="Camera shape">
            {SHAPES.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={id === shape}
                onClick={() => setShape(id)}
              >
                <i className={`fx-shape-dot is-${id}`} />
                {id[0].toUpperCase() + id.slice(1)}
              </button>
            ))}
          </div>
          <h3>Ten camera shapes</h3>
          <p>Circle to hexagon, and one shaped like a blimp. Move and resize it anywhere.</p>
        </div>
        <EffectsCard />
      </div>
    </section>
  );
}

/** Parts of one video, each with its own camera effects. */
const EFFECT_PARTS = [
  { id: "filmed", name: "As filmed", size: 3 },
  { id: "room", name: "Dusk dunes", size: 4 },
  { id: "noir", name: "Noir", size: 3 },
];

/** One of the rooms you can stand in, painted just as the app does it. */
function paintRoom(canvas: HTMLCanvasElement | null) {
  const ctx = canvas?.getContext("2d");
  if (canvas && ctx) paintWallpaper(ctx, "dunes-dusk", canvas.width, canvas.height);
}

function EffectsCard() {
  const [watch, isSeen] = useSeen<HTMLDivElement>();
  const [isHeld, setIsHeld] = useState(false);
  const [active, setActive] = useCycle(EFFECT_PARTS.length, 2600, isSeen && !isHeld);
  return (
    <div
      ref={watch}
      className="fx-looks-card is-wide fx-effects"
      onPointerEnter={() => setIsHeld(true)}
      onPointerLeave={() => setIsHeld(false)}
    >
      <div className="fx-effects-stage" data-look={EFFECT_PARTS[active].id}>
        {/* eslint-disable @next/next/no-img-element */}
        <img src="/demo/face-maya.jpg" alt="" loading="lazy" />
        <canvas ref={paintRoom} width={832} height={572} />
        <img src="/demo/cutout-maya.webp" alt="" loading="lazy" />
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <div className="fx-effects-side">
        <h3>A new look, halfway through</h3>
        <p>
          Blur or replace your room, add a filter, brighten and touch up. For the whole video, or
          just one part of it.
        </p>
        <div className="fx-effects-track" role="radiogroup" aria-label="Part of the video">
          {EFFECT_PARTS.map(({ id, name, size }, index) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={index === active}
              style={{ flexGrow: size }}
              onClick={() => setActive(index)}
            >
              {name}
            </button>
          ))}
        </div>
        <Path
          steps={[
            "Studio",
            "Timeline",
            <Chip key="c" icon={Sparkles}>
              Effects
            </Chip>,
          ]}
        />
      </div>
    </div>
  );
}

/* ---- Your storage. ---- */

const DRIVE_FILES = [
  { name: "Q4 revenue walkthrough", meta: "2:41 · 38 MB", tone: "a" },
  { name: "Onboarding, step by step", meta: "4:05 · 61 MB", tone: "b" },
  { name: "Bug: checkout total", meta: "Screenshot · 640 KB", tone: "c" },
  { name: "Design review notes", meta: "1:12 · 17 MB", tone: "d" },
  { name: "Weekly update", meta: "3:30 · 52 MB", tone: "e" },
  { name: "Pricing page feedback", meta: "0:58 · 12 MB", tone: "f" },
];

function YourStorage() {
  return (
    <section className="fx-section">
      <Heading eyebrow="Storage" title="Your storage." quiet="Your videos stay yours.">
        Connect a bucket of your own, and every take uploads straight to it.
      </Heading>
      <Play className="fx-laptop is-big">
        <div className="fx-laptop-lid">
          <Desktop className="fx-store-scene">
            <div className="fx-win fx-drive">
              <TitleBar title="Your bucket › Blimp" />
              <div className="fx-drive-body">
                <aside>
                  <span className="is-on">Blimp</span>
                  <span>Backups</span>
                  <span>Website</span>
                  <span>Design files</span>
                </aside>
                <div className="fx-drive-grid">
                  {DRIVE_FILES.map((file, index) => (
                    <figure key={file.name} style={{ "--i": index } as CSSProperties}>
                      <span className={`fx-drive-thumb is-${file.tone}`}>
                        {file.tone === "c" ? (
                          <span className="fx-drive-win" />
                        ) : (
                          <span className="fx-drive-screen">
                            <Mock>
                              <Dashboard />
                            </Mock>
                          </span>
                        )}
                        {file.tone !== "c" && (
                          <Face who={index % 2 ? "theo" : "maya"} still className="fx-drive-face" />
                        )}
                        <span className="fx-drive-len">
                          {file.tone === "c" ? <ImagePlay /> : <Film />}
                          {file.meta.split(" · ")[0]}
                        </span>
                      </span>
                      <figcaption>
                        <b>{file.name}</b>
                        <small>{file.meta}</small>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </div>
            <span className="fx-store-toast">
              <Cloud /> Uploaded to your bucket
            </span>
          </Desktop>
        </div>
        <div className="fx-laptop-base" />
      </Play>
      <div className="fx-facts">
        <div>
          <Database />
          <b>Any S3-compatible bucket</b>
          <p>Amazon S3, Cloudflare R2, Backblaze B2 and more. Google Drive if you host Blimp.</p>
        </div>
        <div>
          <FileText />
          <b>Blimp keeps the edits</b>
          <p>Titles, cuts and comments live in Blimp. The video stays in your storage.</p>
        </div>
        <div>
          <Timer />
          <b>Try it first</b>
          <p>Before you connect anything, videos and screenshots are kept for 7 days.</p>
        </div>
      </div>
    </section>
  );
}

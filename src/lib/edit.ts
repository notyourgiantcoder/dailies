import { z } from "zod";
import { CAMERA_SHAPES } from "@/render/shapes";
import { BACKDROP_IDS, DEFAULT_BACKDROP, WALLPAPER_IDS } from "./backdrops";

/**
 * Everything the editors can change. The video and image files are never
 * touched: `render/scene.ts` reads this and draws it live, which is why edits
 * reach a shared link with no export.
 */

export const MAX_DURATION_MS = 10 * 60 * 1000;

const unit = z.number().min(0).max(1);
const milliseconds = z.number().min(0).max(MAX_DURATION_MS);
const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Colours look like #4f9a0a");
const id = z.string().min(1).max(32);

/** A stretch of the original video. Cuts never move these, so they stay on what they were put on. */
const span = { id, startMs: milliseconds, endMs: milliseconds };
export type Span = { id: string; startMs: number; endMs: number };

/** The cut-outs show the speaker with their background taken away, beside the screen. */
export const LAYOUT_IDS = [
  "both",
  "split",
  "screen",
  "camera",
  "cutout-left",
  "cutout-right",
] as const;
const layout = z.enum(LAYOUT_IDS);
export type Layout = z.infer<typeof layout>;

export const backgroundSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("wallpaper"), id: z.enum(WALLPAPER_IDS) }),
  /** The owner's own picture. The version changes with each upload, so caches notice. */
  z.object({ type: z.literal("image"), version: z.string().min(1).max(32) }),
  z.object({ type: z.literal("color"), color }),
  z.object({
    type: z.literal("gradient"),
    from: color,
    to: color,
    angle: z.number().min(0).max(360),
  }),
]);
export type Background = z.infer<typeof backgroundSchema>;

/** A path longer than this is sampled further apart, never cut short. */
export const MAX_PATH_POINTS = 120;

const zoomSchema = z.object({
  ...span,
  /** The point to zoom towards, as a fraction of the picture. */
  x: unit,
  y: unit,
  scale: z.number().min(1.1).max(4.5),
  /** Where it looks as it follows the pointer: [ms, x, y]. Without one it holds still. */
  path: z
    .array(z.tuple([milliseconds, unit, unit]))
    .max(MAX_PATH_POINTS)
    .optional(),
});
export type Zoom = z.infer<typeof zoomSchema>;
export type ZoomPath = NonNullable<Zoom["path"]>;

const clipSchema = z.object({ ...span, speed: z.number().min(0.25).max(8) });
export type Clip = z.infer<typeof clipSchema>;

const sceneSchema = z.object({ ...span, layout });
export type Scene = z.infer<typeof sceneSchema>;

export const MARK_TYPES = [
  "arrow",
  "line",
  "box",
  "ellipse",
  "pen",
  "highlighter",
  "text",
  "step",
  "blur",
  "pixelate",
  "spotlight",
] as const;

/** A long scribble is thinned out to this many points. */
export const MAX_POINTS = 400;

/** Drawn by hand, so they keep the path the pointer took. */
export const FREEHAND_MARKS = ["pen", "highlighter"] as const;
export const isFreehand = (type: MarkType) => (FREEHAND_MARKS as readonly string[]).includes(type);

/**
 * Something drawn on the picture. Positions are fractions of the uncropped
 * picture, so a mark stays on what it points at through crops and zooms.
 */
const markSchema = z.object({
  ...span,
  type: z.enum(MARK_TYPES),
  x: z.number().min(-2).max(3),
  y: z.number().min(-2).max(3),
  /** Negative for an arrow that points left or up. */
  width: z.number().min(-3).max(3),
  height: z.number().min(-3).max(3),
  color,
  /** Line thickness, blur strength or outside darkness, depending on the type. */
  strength: unit,
  isFilled: z.boolean(),
  text: z.string().max(280),
  /** A pen or highlighter's path, as fractions of the mark's own box, so it moves and scales. */
  points: z
    .array(z.tuple([z.number().min(-0.01).max(1.01), z.number().min(-0.01).max(1.01)]))
    .max(MAX_POINTS)
    .optional(),
});
export type Mark = z.infer<typeof markSchema>;
export type MarkType = Mark["type"];

export const ASPECTS = {
  auto: null,
  wide: 16 / 9,
  classic: 4 / 3,
  square: 1,
  tall: 3 / 4,
  vertical: 9 / 16,
} as const;
export type Aspect = keyof typeof ASPECTS;

const cropSchema = z.object({
  x: unit,
  y: unit,
  width: z.number().min(0.05).max(1),
  height: z.number().min(0.05).max(1),
});
export type Crop = z.infer<typeof cropSchema>;
export const FULL_CROP: Crop = { x: 0, y: 0, width: 1, height: 1 };

export const CAPTION_STYLES = ["clean", "boxed", "highlight", "bold"] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

export const DEFAULT_CAPTIONS: {
  isOn: boolean;
  style: CaptionStyle;
  position: "bottom" | "top";
  size: number;
  color: string;
} = { isOn: false, style: "highlight", position: "bottom", size: 1, color: "#ffd60a" };

/** Subtitles drawn on the video from the transcript. Edits saved before them get the default. */
const captionsSchema = z
  .object({
    isOn: z.boolean(),
    style: z.enum(CAPTION_STYLES),
    position: z.enum(["bottom", "top"]),
    size: z.number().min(0.6).max(1.6),
    /** The colour of the word being said, for styles that mark it. */
    color,
  })
  .default(DEFAULT_CAPTIONS);
export type Captions = z.infer<typeof captionsSchema>;

export const CAMERA_FILTERS = [
  "none",
  "vivid",
  "warm",
  "cool",
  "rosy",
  "film",
  "mono",
  "noir",
] as const;
export type CameraFilter = (typeof CAMERA_FILTERS)[number];

/** What stands behind the person in the camera, in place of their real room. */
const roomSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("real") }),
  z.object({ type: z.literal("blur"), amount: unit }),
  z.object({ type: z.literal("wallpaper"), id: z.enum(WALLPAPER_IDS) }),
  z.object({ type: z.literal("color"), color }),
]);
export type Room = z.infer<typeof roomSchema>;
/** The two blurs people can pick, as on a video call. */
export const ROOM_BLURS = { slight: 0.25, strong: 0.75 };

export const effectsSchema = z.object({
  room: roomSchema,
  filter: z.enum(CAMERA_FILTERS),
  /** Brightens the person and settles the room behind them. */
  light: unit,
  /** Smooths skin. */
  soften: unit,
});
export type CameraEffects = z.infer<typeof effectsSchema>;
export const NO_EFFECTS: CameraEffects = {
  room: { type: "real" },
  filter: "none",
  light: 0,
  soften: 0,
};

/** Other camera effects for a stretch of the video, in place of the ones it usually has. */
const effectPartSchema = z.object({ ...span, effects: effectsSchema });
export type EffectPart = z.infer<typeof effectPartSchema>;
export const MAX_EFFECT_PARTS = 100;

export const MAX_SCRIPT_TEXT = 200;
export const MAX_SCRIPT_CHANGES = 300;

/**
 * The person's own words in the script: text they added, or a word they corrected. What was
 * really said is kept with the AI notes and never changed, so either can be taken back.
 */
const scriptChangeSchema = z.object({
  id,
  /** When the word it corrects or follows starts, in the original video. */
  atMs: milliseconds,
  text: z.string().min(1).max(MAX_SCRIPT_TEXT),
  /** The word this corrects, as it was heard. Null for added text. */
  was: z.string().max(200).nullable(),
});
export type ScriptChange = z.infer<typeof scriptChangeSchema>;

/** Sizes are fractions of the stage's longer side, so they look alike in every shape. */
export const editSchema = z.object({
  aspect: z.enum(Object.keys(ASPECTS) as [Aspect, ...Aspect[]]),
  background: backgroundSchema,
  backgroundBlur: unit,
  crop: cropSchema,
  layout,
  frame: z.object({
    padding: z.number().min(0).max(0.2),
    radius: z.number().min(0).max(0.06),
    shadow: unit,
    border: z.object({ width: z.number().min(0).max(0.012), color, opacity: unit }),
    /** Dresses the picture as an app or browser window. */
    window: z.enum(["none", "app", "browser"]),
    address: z.string().max(80),
  }),
  camera: z.object({
    /** Centre of the camera, as a fraction of the stage. */
    x: unit,
    y: unit,
    size: z.number().min(0.08).max(0.45),
    shape: z.enum(CAMERA_SHAPES),
    shadow: unit,
    isMirrored: z.boolean(),
    /** Makes room while the screen is zoomed in. */
    shrinksOnZoom: z.boolean(),
    /** Edits saved before camera effects get none. */
    effects: effectsSchema.default(NO_EFFECTS),
  }),
  sound: z.object({ volume: unit, isMuted: z.boolean() }),
  captions: captionsSchema,
  /** The parts that are kept, in order. Empty means all of it. */
  clips: z.array(clipSchema).max(200),
  scenes: z.array(sceneSchema).max(100),
  zooms: z.array(zoomSchema).max(100),
  /** Edits saved before effects could change along the way get none. */
  effectParts: z.array(effectPartSchema).max(MAX_EFFECT_PARTS).default([]),
  marks: z.array(markSchema).max(200),
  /** Edits saved before people could write in the script get none. */
  script: z.array(scriptChangeSchema).max(MAX_SCRIPT_CHANGES).default([]),
});
export type Edit = z.infer<typeof editSchema>;

export const DEFAULT_EDIT: Edit = {
  aspect: "wide",
  background: { type: "wallpaper", id: DEFAULT_BACKDROP },
  backgroundBlur: 0,
  crop: FULL_CROP,
  layout: "both",
  frame: {
    padding: 0.05,
    radius: 0.012,
    shadow: 0.5,
    border: { width: 0, color: "#ffffff", opacity: 0.5 },
    window: "none",
    address: "",
  },
  camera: {
    x: 0.87,
    y: 0.79,
    size: 0.18,
    shape: "circle",
    shadow: 0.5,
    isMirrored: false,
    shrinksOnZoom: true,
    effects: NO_EFFECTS,
  },
  sound: { volume: 1, isMuted: false },
  captions: DEFAULT_CAPTIONS,
  clips: [],
  scenes: [],
  zooms: [],
  effectParts: [],
  marks: [],
  script: [],
};

/** What a look preset keeps: the styling, never anything tied to one video. */
export const lookSchema = editSchema.pick({
  aspect: true,
  background: true,
  backgroundBlur: true,
  layout: true,
  frame: true,
  camera: true,
  captions: true,
});
export type Look = z.infer<typeof lookSchema>;

/** Edits saved before clips and new backgrounds existed. */
const olderEditSchema = z.object({
  backdrop: z.enum(BACKDROP_IDS),
  layout,
  frame: z.object({ padding: z.number(), radius: z.number(), shadow: z.number() }),
  camera: z.object({
    x: unit,
    y: unit,
    size: z.number(),
    shape: z.enum(["circle", "rounded", "wide"]),
  }),
  trim: z.object({ startMs: z.number(), endMs: z.number().nullable() }),
  zooms: z.array(zoomSchema),
});

/** Reads a saved edit of any age, so links sent long ago keep working. */
export function readEdit(saved: unknown, durationMs: number): Edit {
  const current = editSchema.safeParse(saved);
  if (current.success) return current.data;
  const older = olderEditSchema.safeParse(saved);
  if (!older.success) return DEFAULT_EDIT;

  const { backdrop, frame, camera, trim, zooms, layout } = older.data;
  const isTrimmed = trim.startMs > 0 || trim.endMs !== null;
  return {
    ...DEFAULT_EDIT,
    layout,
    zooms,
    background: { type: "wallpaper", id: backdrop },
    frame: { ...DEFAULT_EDIT.frame, ...frame },
    camera: { ...DEFAULT_EDIT.camera, ...camera, shadow: frame.shadow, shrinksOnZoom: false },
    clips: isTrimmed
      ? [{ id: "trim", startMs: trim.startMs, endMs: trim.endMs ?? durationMs, speed: 1 }]
      : [],
  };
}

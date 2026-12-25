import { z } from "zod";
import { CAMERA_SHAPES } from "@/render/shapes";
import { isAutoZoom, withAutoZooms } from "./auto-zoom";
import { WALLPAPER_IDS, wallpaperName } from "./backdrops";
import {
  ASPECTS,
  type Aspect,
  CAMERA_FILTERS,
  type CameraEffects,
  CAPTION_STYLES,
  type Clip,
  type Edit,
  editSchema,
  LAYOUT_IDS,
  MAX_EFFECT_PARTS,
  ROOM_BLURS,
  type Room,
  type Scene,
  type Span,
} from "./edit";
import { formatTime } from "./format";
import type { CursorTrack } from "./recording";
import { type Pace, PACES } from "./silence";
import {
  clamp,
  clipsOf,
  effectsAt,
  gapsBetween,
  keptShare,
  MIN_SPAN_MS,
  type Range,
  removeRanges,
  restoreRange,
  totalLength,
} from "./timeline";
import { isFiller, type Word } from "./words";

/**
 * What an AI may do to a video: the chat in Studio, and agents that connect over MCP. A model
 * picks from these actions and Blimp carries them out, so it can't make an edit Studio couldn't,
 * and the answer says what really changed. Times are in seconds of the original video, as in the
 * transcript.
 *
 * Every field is required and may be null, and there are no number limits, because that is all
 * Groq's strict mode takes. Numbers are brought into range when an action is applied.
 */

const named = <T extends string>(type: T) => z.enum([type]);
const seconds = z.number();

export const actionSchema = z.union([
  z
    .object({ type: named("cut"), from: seconds, to: seconds })
    .describe("Cut a stretch out of the video."),
  z
    .object({ type: named("cut_words"), text: z.string(), everywhere: z.boolean() })
    .describe("Cut words that are said, copied exactly from the transcript."),
  z
    .object({ type: named("keep_only"), from: seconds, to: seconds })
    .describe("Keep one stretch and cut everything else."),
  z
    .object({ type: named("restore"), from: seconds, to: seconds })
    .describe("Bring a cut stretch back."),
  z
    .object({ type: named("restore_all") })
    .describe("Bring back everything that was cut and reset the speed."),
  z
    .object({ type: named("remove_silences"), pace: z.enum(["natural", "fast", "faster"]) })
    .describe("Cut pauses. Natural keeps the most, faster keeps the least."),
  z.object({ type: named("remove_fillers") }).describe("Cut every um and uh."),
  z
    .object({
      type: named("speed"),
      from: seconds.nullable(),
      to: seconds.nullable(),
      speed: z.number(),
    })
    .describe("Play a stretch faster or slower, from 0.25 to 8. Null times mean all of it."),
  z
    .object({
      type: named("zoom"),
      from: seconds,
      to: seconds,
      x: z.number(),
      y: z.number(),
      scale: z.number(),
    })
    .describe("Zoom towards a point. x and y run from 0 (left, top) to 1. Scale is 1.1 to 4.5."),
  z
    .object({ type: named("auto_zoom") })
    .describe("Zoom in where the pointer stopped and follow it. Needs a pointer track."),
  z.object({ type: named("clear_zooms") }).describe("Remove every zoom."),
  z
    .object({
      type: named("layout"),
      layout: z.enum(LAYOUT_IDS),
      from: seconds.nullable(),
      to: seconds.nullable(),
    })
    .describe("Arrange screen and camera. Null times mean the whole video."),
  z
    .object({ type: named("wallpaper"), id: z.enum(WALLPAPER_IDS) })
    .describe("Put a wallpaper behind the video."),
  z
    .object({ type: named("background_color"), color: z.string() })
    .describe("Put one colour behind the video, like #1a2b3c."),
  z
    .object({ type: named("background_gradient"), start: z.string(), end: z.string() })
    .describe("Put a gradient of two colours, like #1a2b3c, behind the video."),
  z
    .object({
      type: named("frame"),
      padding: z.number().nullable(),
      roundness: z.number().nullable(),
      shadow: z.number().nullable(),
      window: z.enum(["none", "app", "browser"]).nullable(),
    })
    .describe("Space around the screen, its corners and shadow, each from 0 to 1. Null keeps it."),
  z
    .object({
      type: named("camera"),
      corner: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]).nullable(),
      size: z.enum(["small", "medium", "large"]).nullable(),
      shape: z.enum(CAMERA_SHAPES).nullable(),
      mirrored: z.boolean().nullable(),
    })
    .describe("Move or restyle the camera bubble. Null keeps what's there."),
  z
    .object({
      type: named("camera_effects"),
      room: z.enum(["real", "slight-blur", "blur", ...WALLPAPER_IDS]).nullable(),
      filter: z.enum(CAMERA_FILTERS).nullable(),
      light: z.number().nullable(),
      soften: z.number().nullable(),
      from: seconds.nullable(),
      to: seconds.nullable(),
    })
    .describe(
      "Effects on the camera, like a video call's. Room blurs or replaces what is behind the person. Light brightens them and soften smooths skin, each 0 to 1. Null keeps what's there. Null times mean the whole video.",
    ),
  z
    .object({ type: named("shape"), aspect: z.enum(Object.keys(ASPECTS) as [Aspect, ...Aspect[]]) })
    .describe("The video's shape: wide 16:9, vertical 9:16, square, classic 4:3, tall 3:4."),
  z
    .object({
      type: named("subtitles"),
      on: z.boolean(),
      style: z.enum(CAPTION_STYLES).nullable(),
      position: z.enum(["bottom", "top"]).nullable(),
    })
    .describe("Show or hide subtitles."),
  z
    .object({ type: named("text"), text: z.string(), from: seconds, to: seconds })
    .describe("Write a short title over the video for a while."),
  z
    .object({ type: named("volume"), level: z.number() })
    .describe("Set the volume from 0 (muted) to 1."),
]);
export type Action = z.infer<typeof actionSchema>;

export const MAX_ACTIONS = 20;
export const MAX_MESSAGE = 1000;
export const MAX_HISTORY = 8;

export const replySchema = z.object({
  reply: z.string(),
  actions: z.array(actionSchema),
});
export type AssistantReply = z.infer<typeof replySchema>;

export const askSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(MAX_MESSAGE),
      }),
    )
    .min(1)
    .max(MAX_HISTORY)
    .refine((messages) => messages.at(-1)?.role === "user", "Ask something first."),
  /** The edit as it is on screen, which may be newer than the saved one. */
  edit: editSchema,
  timeMs: z.number().min(0),
});
export type AskInput = z.infer<typeof askSchema>;

/** What is known about the video an action is applied to. */
export type VideoFacts = {
  durationMs: number;
  words: readonly Word[];
  cursor?: CursorTrack;
  hasScreen: boolean;
  hasCamera: boolean;
  /** Quiet stretches measured from the sound. Without it, pauses between words are used. */
  silences?: (pace: Pace) => Range[];
  makeId: () => string;
};

/** Nothing changed, for this reason. The reason is shown to whoever asked. */
class Skip extends Error {}

/** A little room either side of a filler, so the words around it don't clip. */
const FILLER_PAD_MS = 40;
const CAMERA_SIZES = { small: 0.13, medium: 0.18, large: 0.27 };
const CORNER_GAP = 0.13;
const MOST_ZOOMS = 100;

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const secondsText = (ms: number) => `${(ms / 1000).toFixed(1).replace(/\.0$/, "")}s`;
const count = (many: number, what: string) => `${many} ${what}${many === 1 ? "" : "s"}`;
const spanText = ({ startMs, endMs }: Range) => `${formatTime(startMs)}–${formatTime(endMs)}`;

const roomText = (room: Room) => {
  if (room.type === "real") return "the real room";
  if (room.type === "blur") return "a blurred room";
  return room.type === "wallpaper" ? `${wallpaperName(room.id)} behind you` : "a plain room";
};

/** Puts a part on its row. Any others there give way, keeping what's left on either side. */
const withPart = <T extends Span>(parts: T[], part: T, makeId: () => string): T[] =>
  [
    part,
    ...parts.flatMap((other): T[] =>
      [
        { ...other, endMs: Math.min(other.endMs, part.startMs) },
        { ...other, id: makeId(), startMs: Math.max(other.startMs, part.endMs) },
      ].filter((piece) => piece.endMs - piece.startMs >= MIN_SPAN_MS),
    ),
  ].sort((a, b) => a.startMs - b.startMs);

/** Pauses between words, for when only the transcript is at hand. */
export function pausesBetween(words: readonly Word[], durationMs: number, pace: Pace): Range[] {
  if (words.length === 0) return [];
  const { minMs, padMs } = PACES[pace];
  const edges = [{ startMs: 0, endMs: 0 }, ...words, { startMs: durationMs, endMs: durationMs }];
  return edges.slice(1).flatMap((next, index) => {
    const before = edges[index];
    if (next.startMs - before.endMs < minMs) return [];
    return [
      {
        startMs: index === 0 ? 0 : before.endMs + padMs,
        endMs: index === words.length ? durationMs : next.startMs - padMs,
      },
    ];
  });
}

/** Every place these words are said in a row, whatever their capitals and punctuation. */
export function findWords(words: readonly Word[], text: string): Range[] {
  const wanted = text.split(/\s+/).map(plain).filter(Boolean);
  if (wanted.length === 0) return [];
  const spoken = words.flatMap((word) => {
    const heard = plain(word.text);
    return heard ? [{ ...word, heard }] : [];
  });
  const found: Range[] = [];
  for (let at = 0; at + wanted.length <= spoken.length; at++) {
    if (!wanted.every((word, offset) => spoken[at + offset].heard === word)) continue;
    found.push({ startMs: spoken[at].startMs, endMs: spoken[at + wanted.length - 1].endMs });
    at += wanted.length - 1;
  }
  return found;
}

/** Sets the speed inside a stretch, splitting the clips it starts or ends in. */
function withSpeed(clips: Clip[], range: Range, speed: number, makeId: () => string): Clip[] {
  return clips.flatMap((clip) => {
    const startMs = Math.max(clip.startMs, range.startMs);
    const endMs = Math.min(clip.endMs, range.endMs);
    if (endMs <= startMs) return [clip];
    return [
      { ...clip, endMs: startMs },
      { ...clip, startMs, endMs, speed },
      { ...clip, startMs: endMs },
    ]
      .filter((piece) => piece.endMs > piece.startMs)
      .map((piece, index) => (index === 0 ? piece : { ...piece, id: makeId() }));
  });
}

function hexOf(color: string) {
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color.trim());
  const full = short
    ? short
        .slice(1)
        .map((digit) => digit + digit)
        .join("")
    : color.trim();
  const match = /^#?([0-9a-f]{6})$/i.exec(full);
  if (!match) throw new Skip(`${color} isn't a colour Blimp can read.`);
  return `#${match[1].toLowerCase()}`;
}

/** Carries out one action, returning the new edit and what to say about it. */
function apply(edit: Edit, action: Action, facts: VideoFacts): [Edit, string] {
  const { durationMs, words, makeId } = facts;
  const clips = clipsOf(edit.clips, durationMs);
  const toMs = (value: number) => Math.round(clamp(value * 1000, 0, durationMs));
  const rangeOf = (from: number, to: number): Range => {
    const range = { startMs: toMs(Math.min(from, to)), endMs: toMs(Math.max(from, to)) };
    if (range.endMs - range.startMs < 1) throw new Skip("That stretch isn't in the video.");
    return range;
  };
  const longEnough = (range: Range) => {
    if (range.endMs - range.startMs >= Math.min(MIN_SPAN_MS, durationMs)) return range;
    throw new Skip(`${spanText(range)} is too short for that.`);
  };
  const needsWords = () => {
    if (words.length === 0) throw new Skip("This video has no script yet, so there are no words.");
  };
  const cut = (ranges: Range[]): Edit => {
    const next = removeRanges(clips, ranges, makeId);
    if (next === clips) throw new Skip("That would cut the whole video, so it was left alone.");
    return { ...edit, clips: next };
  };
  const stillThere = (range: Range) => keptShare(clips, range) > 0.5;

  switch (action.type) {
    case "cut": {
      const range = rangeOf(action.from, action.to);
      if (keptShare(clips, range) === 0) throw new Skip(`${spanText(range)} was already cut.`);
      return [cut([range]), `Cut ${spanText(range)}`];
    }
    case "cut_words": {
      needsWords();
      const said = findWords(words, action.text);
      if (said.length === 0) throw new Skip(`“${action.text}” isn't in the script.`);
      const kept = said.filter(stillThere);
      if (kept.length === 0) throw new Skip(`“${action.text}” was already cut.`);
      const chosen = action.everywhere ? kept : kept.slice(0, 1);
      const times = chosen.length > 1 ? ` ${chosen.length} times` : "";
      return [cut(chosen), `Cut “${action.text}”${times}`];
    }
    case "keep_only": {
      const range = longEnough(rangeOf(action.from, action.to));
      const others = [
        { startMs: 0, endMs: range.startMs },
        { startMs: range.endMs, endMs: durationMs },
      ];
      return [cut(others), `Kept only ${spanText(range)}`];
    }
    case "restore": {
      const range = rangeOf(action.from, action.to);
      if (keptShare(clips, range) === 1) throw new Skip(`${spanText(range)} wasn't cut.`);
      return [
        { ...edit, clips: restoreRange(clips, range, makeId) },
        `Brought back ${spanText(range)}`,
      ];
    }
    case "restore_all":
      if (edit.clips.length === 0) throw new Skip("Nothing was cut.");
      return [{ ...edit, clips: [] }, "Brought back everything that was cut"];
    case "remove_silences": {
      if (!facts.silences) needsWords();
      const quiet = (
        facts.silences?.(action.pace) ?? pausesBetween(words, durationMs, action.pace)
      ).filter(stillThere);
      if (quiet.length === 0) throw new Skip("There are no pauses long enough to cut.");
      return [cut(quiet), `Cut ${count(quiet.length, "pause")}`];
    }
    case "remove_fillers": {
      needsWords();
      const fillers = words
        .filter(isFiller)
        .map((word) => ({
          startMs: word.startMs - FILLER_PAD_MS,
          endMs: word.endMs + FILLER_PAD_MS,
        }))
        .filter(stillThere);
      if (fillers.length === 0) throw new Skip("There are no ums or uhs in the script.");
      return [cut(fillers), `Cut ${count(fillers.length, "filler word")}`];
    }
    case "speed": {
      const range = rangeOf(action.from ?? 0, action.to ?? durationMs / 1000);
      if (keptShare(clips, range) === 0) throw new Skip(`${spanText(range)} was cut.`);
      const speed = Math.round(clamp(action.speed, 0.25, 8) * 100) / 100;
      const isAll = range.startMs === 0 && range.endMs === durationMs;
      return [
        { ...edit, clips: withSpeed(clips, range, speed, makeId) },
        `Set ${isAll ? "the video" : spanText(range)} to ${speed}×`,
      ];
    }
    case "zoom": {
      const range = longEnough(rangeOf(action.from, action.to));
      const zoom = {
        id: makeId(),
        ...range,
        x: clamp(action.x, 0, 1),
        y: clamp(action.y, 0, 1),
        scale: clamp(action.scale, 1.1, 4.5),
      };
      // A new zoom takes the place of any it would overlap.
      const others = edit.zooms.filter(
        (other) => other.endMs <= range.startMs || other.startMs >= range.endMs,
      );
      if (others.length >= MOST_ZOOMS) throw new Skip("This video has as many zooms as it can.");
      return [{ ...edit, zooms: [...others, zoom] }, `Zoomed in at ${spanText(range)}`];
    }
    case "auto_zoom": {
      if (!facts.cursor || facts.cursor.length < 2) {
        throw new Skip(
          "This video has no pointer to follow. Record your screen in the desktop app for that.",
        );
      }
      const next = withAutoZooms(edit, facts.cursor, durationMs);
      const made = next.zooms.filter(isAutoZoom).length;
      if (made === 0) throw new Skip("The pointer never rested long enough to zoom in on.");
      return [next, `Added ${count(made, "zoom")} that follow${made === 1 ? "s" : ""} the cursor`];
    }
    case "clear_zooms":
      if (edit.zooms.length === 0) throw new Skip("There were no zooms.");
      return [{ ...edit, zooms: [] }, `Removed ${count(edit.zooms.length, "zoom")}`];
    case "layout": {
      const { layout } = action;
      if (!facts.hasCamera && layout !== "screen") throw new Skip("This video has no camera.");
      if (!facts.hasScreen && layout !== "camera") throw new Skip("This video has no screen.");
      const name = layout.replace("-", " ");
      if (action.from === null && action.to === null) {
        return [{ ...edit, layout, scenes: [] }, `Changed the layout to ${name}`];
      }
      const range = longEnough(rangeOf(action.from ?? 0, action.to ?? durationMs / 1000));
      const part: Scene = { id: makeId(), ...range, layout };
      const scenes = withPart(edit.scenes, part, makeId);
      return [{ ...edit, scenes }, `Changed the layout to ${name} at ${spanText(range)}`];
    }
    case "wallpaper":
      return [
        { ...edit, background: { type: "wallpaper", id: action.id } },
        `Changed the background to ${wallpaperName(action.id)}`,
      ];
    case "background_color": {
      const color = hexOf(action.color);
      return [{ ...edit, background: { type: "color", color } }, `Made the background ${color}`];
    }
    case "background_gradient": {
      const [from, to] = [hexOf(action.start), hexOf(action.end)];
      return [
        { ...edit, background: { type: "gradient", from, to, angle: 135 } },
        `Made the background a gradient from ${from} to ${to}`,
      ];
    }
    case "frame": {
      const share = (value: number | null, most: number, now: number) =>
        value === null ? now : clamp(value, 0, 1) * most;
      const { padding, roundness, shadow, window } = action;
      if ([padding, roundness, shadow, window].every((value) => value === null)) {
        throw new Skip("Nothing about the frame was changed.");
      }
      const frame = {
        ...edit.frame,
        padding: share(padding, 0.2, edit.frame.padding),
        radius: share(roundness, 0.06, edit.frame.radius),
        shadow: share(shadow, 1, edit.frame.shadow),
        window: window ?? edit.frame.window,
      };
      return [{ ...edit, frame }, "Changed the frame around the screen"];
    }
    case "camera": {
      if (!facts.hasCamera) throw new Skip("This video has no camera.");
      const { corner, size, shape, mirrored } = action;
      if ([corner, size, shape, mirrored].every((value) => value === null)) {
        throw new Skip("Nothing about the camera was changed.");
      }
      const camera = { ...edit.camera };
      if (corner) {
        camera.x = corner.endsWith("left") ? CORNER_GAP : 1 - CORNER_GAP;
        camera.y = corner.startsWith("top") ? 0.21 : 0.79;
      }
      if (size) camera.size = CAMERA_SIZES[size];
      if (shape) camera.shape = shape;
      if (mirrored !== null) camera.isMirrored = mirrored;
      const changes = [
        corner && `to the ${corner.replace("-", " ")}`,
        size && size,
        shape && shape,
        mirrored !== null && (mirrored ? "mirrored" : "not mirrored"),
      ].filter(Boolean);
      return [{ ...edit, camera }, `Changed the camera: ${changes.join(", ")}`];
    }
    case "camera_effects": {
      if (!facts.hasCamera) throw new Skip("This video has no camera.");
      const { room, filter, light, soften } = action;
      if ([room, filter, light, soften].every((value) => value === null)) {
        throw new Skip("Nothing about the camera's effects was changed.");
      }
      const changed = (before: CameraEffects) => {
        const effects = { ...before };
        if (room === "real") effects.room = { type: "real" };
        else if (room === "slight-blur" || room === "blur") {
          const amount = room === "blur" ? ROOM_BLURS.strong : ROOM_BLURS.slight;
          effects.room = { type: "blur", amount };
        } else if (room) effects.room = { type: "wallpaper", id: room };
        if (filter) effects.filter = filter;
        if (light !== null) effects.light = clamp(light, 0, 1);
        if (soften !== null) effects.soften = clamp(soften, 0, 1);
        return effects;
      };
      const isWhole = action.from === null && action.to === null;
      const range = isWhole
        ? null
        : longEnough(rangeOf(action.from ?? 0, action.to ?? durationMs / 1000));
      const effects = changed(range ? effectsAt(edit, range.startMs).to : edit.camera.effects);
      const changes = [
        room && roomText(effects.room),
        filter && (filter === "none" ? "no filter" : `${filter} filter`),
        light !== null && `light ${Math.round(effects.light * 100)}%`,
        soften !== null && `touch-up ${Math.round(effects.soften * 100)}%`,
      ].filter(Boolean);
      const done = `Changed the camera's effects: ${changes.join(", ")}`;
      if (range) {
        const effectParts = withPart(edit.effectParts, { id: makeId(), ...range, effects }, makeId);
        if (effectParts.length > MAX_EFFECT_PARTS) {
          throw new Skip("The camera's effects change as often as they can already.");
        }
        return [{ ...edit, effectParts }, `${done}, at ${spanText(range)}`];
      }
      // Parts with effects of their own get this change too, and keep the rest of theirs.
      const effectParts = edit.effectParts.map((part) => ({
        ...part,
        effects: changed(part.effects),
      }));
      return [{ ...edit, camera: { ...edit.camera, effects }, effectParts }, done];
    }
    case "shape":
      return [
        { ...edit, aspect: action.aspect },
        `Made the video ${action.aspect === "auto" ? "fit its content" : action.aspect}`,
      ];
    case "subtitles": {
      if (action.on) needsWords();
      const captions = {
        ...edit.captions,
        isOn: action.on,
        style: action.style ?? edit.captions.style,
        position: action.position ?? edit.captions.position,
      };
      return [
        { ...edit, captions },
        action.on ? `Turned on ${captions.style} subtitles` : "Turned off subtitles",
      ];
    }
    case "text": {
      const text = action.text.trim().slice(0, 280);
      if (!text) throw new Skip("There was no text to write.");
      const range = longEnough(rangeOf(action.from, action.to));
      const mark = {
        id: makeId(),
        ...range,
        type: "text" as const,
        x: 0.08,
        y: 0.08,
        width: 0.5,
        height: 0.12,
        color: "#ffffff",
        strength: 0.5,
        isFilled: true,
        text,
      };
      return [{ ...edit, marks: [...edit.marks, mark] }, `Wrote “${text}” at ${spanText(range)}`];
    }
    case "volume": {
      const volume = clamp(action.level, 0, 1);
      const isMuted = volume === 0;
      return [
        { ...edit, sound: { volume: isMuted ? edit.sound.volume : volume, isMuted } },
        isMuted ? "Muted the video" : `Set the volume to ${Math.round(volume * 100)}%`,
      ];
    }
  }
}

export type Applied = {
  edit: Edit;
  /** What changed, in words, in order. */
  done: string[];
  /** What couldn't be done, and why. */
  skipped: string[];
};

/** Carries out actions in order. One that can't be done is skipped, and the rest still happen. */
export function applyActions(edit: Edit, actions: readonly Action[], facts: VideoFacts): Applied {
  const result: Applied = { edit, done: [], skipped: [] };
  for (const action of actions.slice(0, MAX_ACTIONS)) {
    try {
      const [next, said] = apply(result.edit, action, facts);
      // The same check a save goes through, so an edit that couldn't be saved is never shown.
      const checked = editSchema.safeParse(next);
      if (!checked.success) throw new Skip("That edit didn't fit this video.");
      result.edit = checked.data;
      result.done.push(said);
    } catch (error) {
      if (!(error instanceof Skip)) throw error;
      result.skipped.push(error.message);
    }
  }
  if (actions.length > MAX_ACTIONS) {
    result.skipped.push(`Only the first ${MAX_ACTIONS} changes were made.`);
  }
  return result;
}

/** The video and how it's edited now, in a few lines a model can read. */
export function describeVideo(edit: Edit, facts: Omit<VideoFacts, "makeId" | "silences">) {
  const { durationMs } = facts;
  const clips = clipsOf(edit.clips, durationMs);
  const gaps = gapsBetween(clips, durationMs);
  const { effects } = edit.camera;
  const background =
    edit.background.type === "wallpaper"
      ? `wallpaper ${edit.background.id}`
      : edit.background.type === "color"
        ? edit.background.color
        : edit.background.type === "gradient"
          ? `gradient ${edit.background.from} to ${edit.background.to}`
          : "the owner's own picture";
  const cuts = gaps
    .slice(0, 40)
    .map((gap) => `${secondsText(gap.startMs)}-${secondsText(gap.endMs)}`);
  const written = edit.script.filter(({ was }) => was === null).map(({ text }) => `"${text}"`);
  const speeds = clips
    .filter((clip) => clip.speed !== 1)
    .map((clip) => `${secondsText(clip.startMs)}-${secondsText(clip.endMs)} at ${clip.speed}x`);
  return [
    `Original length: ${secondsText(durationMs)}. Length after cuts: ${secondsText(totalLength(clips))}.`,
    `Has a screen: ${facts.hasScreen ? "yes" : "no"}. Has a camera: ${facts.hasCamera ? "yes" : "no"}. Has a pointer track: ${(facts.cursor?.length ?? 0) > 1 ? "yes" : "no"}.`,
    `Cut out: ${cuts.join(", ") || "nothing"}${gaps.length > cuts.length ? ", and more" : ""}.`,
    written.length > 0 &&
      `Added to the subtitles by hand, not said aloud: ${written.slice(0, 20).join(", ")}.`,
    speeds.length > 0 && `Speed: ${speeds.slice(0, 20).join(", ")}.`,
    `Zooms: ${edit.zooms.length}. Marks: ${edit.marks.length}. Layout: ${edit.layout}${edit.scenes.length > 0 ? `, with ${count(edit.scenes.length, "change")}` : ""}.`,
    facts.hasCamera &&
      `Camera effects: ${roomText(effects.room)}, ${effects.filter === "none" ? "no filter" : `${effects.filter} filter`}, light ${Math.round(effects.light * 100)}%, touch-up ${Math.round(effects.soften * 100)}%${edit.effectParts.length > 0 ? `, with ${count(edit.effectParts.length, "change")}` : ""}.`,
    `Shape: ${edit.aspect}. Background: ${background}. Subtitles: ${edit.captions.isOn ? `on, ${edit.captions.style}, ${edit.captions.position}` : "off"}. Sound: ${edit.sound.isMuted ? "muted" : `${Math.round(edit.sound.volume * 100)}%`}.`,
  ]
    .filter(Boolean)
    .join("\n");
}

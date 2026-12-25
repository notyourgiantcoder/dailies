"use client";

import { Ban, ChevronDown, Pipette, TriangleAlert, UserRound } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BackgroundSwatch } from "@/components/ui/background-swatch";
import { ColorPopover } from "@/components/ui/color-popover";
import { type WallpaperId, WALLPAPER_IDS, wallpaperName } from "@/lib/backdrops";
import {
  type Background,
  CAMERA_FILTERS,
  type CameraEffects,
  type CameraFilter,
  type Edit,
  type Room,
  ROOM_BLURS,
} from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { videoFile } from "@/lib/video-file";
import { applyFilter } from "@/render/camera-effects";
import { coverCrop } from "@/render/geometry";
import { cutoutTrouble } from "@/render/segment";
import { Section, Slider } from "../controls";
import type { ChangeEdit } from "../use-editor";

/** Rooms shown before "More": one of each look, light and dark. */
const FIRST_ROOMS: WallpaperId[] = [
  "paper",
  "silk-rose",
  "dunes-dusk",
  "silk-lagoon",
  "pistachio",
  "bloom-sky",
  "glass-ink",
  "blackout",
];
const ROOMS = [...FIRST_ROOMS, ...WALLPAPER_IDS.filter((id) => !FIRST_ROOMS.includes(id))];
const PREVIEW_SIDE = 168;

const FILTER_NAMES: Record<CameraFilter, string> = {
  none: "None",
  vivid: "Vivid",
  warm: "Warm",
  cool: "Cool",
  rosy: "Rosy",
  film: "Film",
  mono: "Mono",
  noir: "Noir",
};

const TILE =
  "relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl bg-hover text-soft ring-1 ring-black/10 ring-inset transition-transform hover:scale-[1.04] aria-checked:text-accent-strong aria-checked:outline-[2.5px] aria-checked:outline-offset-2 aria-checked:outline-accent aria-checked:outline-solid [&_svg]:size-5";

type Props = { recording: Recording; edit: Edit; change: ChangeEdit };

/** What a video call offers for your camera, but afterwards: your room, filters and a touch-up. */
export function EffectsPanel({ recording, edit, change }: Props) {
  const still = useCameraStill(recording);
  return (
    <EffectsPicker
      effects={edit.camera.effects}
      onChange={(changes) =>
        change((current) => ({
          ...current,
          camera: { ...current.camera, effects: { ...current.camera.effects, ...changes } },
        }))
      }
      still={still}
      note="This changes how the video plays. The original file behind your link still has your room in it, so export the video if it has to stay private."
    />
  );
}

/** Everything the effects can be, with nothing about where they're used. */
export function EffectsPicker({
  effects,
  onChange,
  still,
  note,
}: {
  effects: CameraEffects;
  onChange: (changes: Partial<CameraEffects>) => void;
  /** A moment of the person's own camera, for the filters to show. */
  still: HTMLCanvasElement | null;
  /** Said under a room that isn't the real one. */
  note: string;
}) {
  const { room } = effects;
  const set = onChange;
  const setRoom = (next: Room) => set({ room: next });

  const trouble = useSyncExternalStore(cutoutTrouble.subscribe, cutoutTrouble.get, () => null);
  const [showsAll, setShowsAll] = useState(false);
  const picked = room.type === "wallpaper" ? room.id : null;
  const isHidden = picked !== null && !FIRST_ROOMS.includes(picked);
  const rooms = showsAll || isHidden ? ROOMS : FIRST_ROOMS;

  return (
    <div className="space-y-5">
      <Section title="Behind you">
        <div role="radiogroup" aria-label="Behind you" className="grid grid-cols-4 gap-2.5">
          <RoomTile
            label="Your real room"
            isPicked={room.type === "real"}
            onPick={() => setRoom({ type: "real" })}
          >
            <Ban />
          </RoomTile>
          <RoomTile
            label="Slight blur"
            isPicked={room.type === "blur" && room.amount < 0.5}
            onPick={() => setRoom({ type: "blur", amount: ROOM_BLURS.slight })}
          >
            <BlurredRoom className="blur-[1.5px]" />
          </RoomTile>
          <RoomTile
            label="Blur"
            isPicked={room.type === "blur" && room.amount >= 0.5}
            onPick={() => setRoom({ type: "blur", amount: ROOM_BLURS.strong })}
          >
            <BlurredRoom className="blur-[5px]" />
          </RoomTile>
          <ColorPopover
            value={room.type === "color" ? room.color : "#1fae5c"}
            onChange={(color) => setRoom({ type: "color", color })}
            label="Colour behind you"
          >
            <button
              type="button"
              role="radio"
              aria-checked={room.type === "color"}
              aria-label="Any colour"
              title="Any colour"
              style={{ background: room.type === "color" ? room.color : undefined }}
              className={TILE}
            >
              <Pipette
                className={room.type === "color" ? "text-white mix-blend-difference" : undefined}
              />
            </button>
          </ColorPopover>
          {rooms.map((id) => (
            <WallpaperRoom
              key={id}
              id={id}
              isPicked={picked === id}
              onPick={() => setRoom({ type: "wallpaper", id })}
            />
          ))}
        </div>
        {!isHidden && (
          <button
            type="button"
            aria-expanded={showsAll}
            onClick={() => setShowsAll(!showsAll)}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-4"
          >
            {showsAll ? "Fewer" : "More"}
            <ChevronDown className={`transition-transform ${showsAll ? "rotate-180" : ""}`} />
          </button>
        )}
        {room.type === "blur" && (
          <Slider
            label="Blur"
            value={room.amount}
            onChange={(amount) => setRoom({ type: "blur", amount })}
          />
        )}
        {room.type !== "real" &&
          (trouble ? (
            <p
              role="status"
              className="flex gap-2 rounded-xl bg-[#fff6e6] px-3 py-2.5 text-sm text-[#7a4b00] [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"
            >
              <TriangleAlert /> This browser can&apos;t tell you apart from your room, so your whole
              camera is blurred here. Try Chrome or Edge.
            </p>
          ) : (
            <p className="text-sm text-soft">{note}</p>
          ))}
      </Section>

      <Section title="Filter">
        <div role="radiogroup" aria-label="Filter" className="grid grid-cols-4 gap-2.5">
          {CAMERA_FILTERS.map((filter) => (
            <div key={filter} className="grid gap-1 text-center text-xs font-medium">
              <button
                type="button"
                role="radio"
                aria-checked={effects.filter === filter}
                aria-label={FILTER_NAMES[filter]}
                onClick={() => set({ filter })}
                className={TILE}
              >
                <FilterPreview filter={filter} still={still} />
              </button>
              <span aria-hidden className={effects.filter === filter ? "" : "text-soft"}>
                {FILTER_NAMES[filter]}
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Look your best">
        <Slider label="Light" value={effects.light} onChange={(light) => set({ light })} />
        <Slider label="Touch-up" value={effects.soften} onChange={(soften) => set({ soften })} />
      </Section>
    </div>
  );
}

function RoomTile({
  label,
  isPicked,
  onPick,
  children,
}: {
  label: string;
  isPicked: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isPicked}
      aria-label={label}
      title={label}
      onClick={onPick}
      className={TILE}
    >
      {children}
    </button>
  );
}

/** A person in front of a dotted wall that is more or less out of focus. */
const BlurredRoom = ({ className }: { className: string }) => (
  <>
    <span
      aria-hidden
      className={`absolute inset-0 bg-[radial-gradient(circle,var(--accent)_28%,transparent_32%)] bg-size-[0.7rem_0.7rem] opacity-50 ${className}`}
    />
    <UserRound className="relative text-ink" />
  </>
);

function WallpaperRoom({
  id,
  isPicked,
  onPick,
}: {
  id: WallpaperId;
  isPicked: boolean;
  onPick: () => void;
}) {
  const [background] = useState<Background>({ type: "wallpaper", id });
  return (
    <RoomTile label={wallpaperName(id)} isPicked={isPicked} onPick={onPick}>
      <BackgroundSwatch background={background} ratio={1} className="absolute inset-0" />
    </RoomTile>
  );
}

/** One moment of the person's own camera, so each filter shows what it does to them. */
function useCameraStill({ id, durationMs }: Recording) {
  const [still, setStill] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let src = "";
    let isGone = false;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const seek = () => (video.currentTime = Math.min(1, durationMs / 2000));
    const keep = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PREVIEW_SIDE;
      const crop = coverCrop(video.videoWidth / video.videoHeight, 1);
      const [width, height] = [PREVIEW_SIDE / crop.width, PREVIEW_SIDE / crop.height];
      const [x, y] = [-crop.x * width, -crop.y * height];
      canvas.getContext("2d")?.drawImage(video, x, y, width, height);
      setStill(canvas);
    };
    video.addEventListener("loadeddata", seek, { once: true });
    video.addEventListener("seeked", keep, { once: true });
    // Without it the filters show on a soft stand-in.
    videoFile(id, "camera")
      .then((file) => {
        if (!isGone) video.src = src = URL.createObjectURL(file);
      })
      .catch(() => undefined);
    return () => {
      isGone = true;
      video.removeEventListener("loadeddata", seek);
      video.removeEventListener("seeked", keep);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(src);
    };
  }, [id, durationMs]);
  return still;
}

function FilterPreview({
  filter,
  still,
}: {
  filter: CameraFilter;
  still: HTMLCanvasElement | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    if (still) ctx.drawImage(still, 0, 0);
    else {
      // Until the camera loads, a soft portrait's worth of tones.
      const tones = ctx.createLinearGradient(0, 0, PREVIEW_SIDE, PREVIEW_SIDE);
      tones.addColorStop(0, "#e9d8c6");
      tones.addColorStop(0.5, "#c58f6c");
      tones.addColorStop(1, "#4f6b7a");
      ctx.fillStyle = tones;
      ctx.fillRect(0, 0, PREVIEW_SIDE, PREVIEW_SIDE);
    }
    applyFilter(ctx, filter);
  }, [filter, still]);
  return (
    <canvas
      ref={canvas}
      width={PREVIEW_SIDE}
      height={PREVIEW_SIDE}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    />
  );
}

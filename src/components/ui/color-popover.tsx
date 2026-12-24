"use client";

import { Pipette } from "lucide-react";
import { Popover } from "radix-ui";
import { type KeyboardEvent, type PointerEvent, type ReactNode, useState } from "react";
import { PANEL } from "./menu";

/**
 * Any colour, picked in a card of Blimp's own instead of the system's colour window: a square
 * for how strong and bright, a strip for the hue, and the hex code to type or paste.
 */

type Hsv = { h: number; s: number; v: number };

export function ColorPopover({
  value,
  onChange,
  label,
  children,
}: {
  /** A hex colour, like #6b43e0. */
  value: string;
  onChange: (hex: string) => void;
  label: string;
  /** The button that opens it. */
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          aria-label={label}
          className={`${PANEL} grid w-64 gap-3 !p-3`}
        >
          <Picker value={value} onChange={onChange} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Picker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  // Kept as hue, strength and brightness, so the hue survives greys, where the hex forgets it.
  const [hsv, setHsv] = useState(() => hexToHsv(value) ?? { h: 260, s: 0.7, v: 0.88 });
  const [shownFor, setShownFor] = useState(value);
  const [draft, setDraft] = useState(value);
  if (value !== shownFor) {
    // Changed from outside, by a swatch or undo.
    setShownFor(value);
    setDraft(value);
    if (hsvToHex(hsv) !== value.toLowerCase()) setHsv(hexToHsv(value) ?? hsv);
  }

  const set = (next: Hsv) => {
    const hex = hsvToHex(next);
    setHsv(next);
    setShownFor(hex);
    setDraft(hex);
    onChange(hex);
  };

  const typed = () => {
    const next = hexToHsv(draft);
    if (next) set(next);
    else setDraft(value);
  };

  const canSample = typeof window !== "undefined" && "EyeDropper" in window;
  const sample = async () => {
    try {
      const { sRGBHex } = await new (
        window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }
      ).EyeDropper().open();
      const next = hexToHsv(sRGBHex);
      if (next) set(next);
    } catch {
      // Pressing Escape cancels it, which is fine.
    }
  };

  const pure = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  return (
    <>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Strength and brightness"
        aria-valuetext={`${Math.round(hsv.s * 100)}% strong, ${Math.round(hsv.v * 100)}% bright`}
        aria-valuenow={Math.round(hsv.s * 100)}
        onPointerDown={(event) => drag(event, (x, y) => set({ ...hsv, s: x, v: 1 - y }))}
        onKeyDown={(event) =>
          nudge(event, (dx, dy) =>
            set({ ...hsv, s: clamp(hsv.s + dx / 50), v: clamp(hsv.v - dy / 50) }),
          )
        }
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${pure})`,
        }}
        className="relative aspect-[4/3] cursor-crosshair touch-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <span
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }}
          className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.3)]"
        />
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onPointerDown={(event) => drag(event, (x) => set({ ...hsv, h: x * 360 }))}
        onKeyDown={(event) =>
          nudge(event, (dx) => set({ ...hsv, h: (hsv.h + dx * 4 + 360) % 360 }))
        }
        style={{
          background:
            "linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00)",
        }}
        className="relative h-3 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <span
          style={{ left: `${(hsv.h / 360) * 100}%`, background: pure }}
          className="pointer-events-none absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.3)]"
        />
      </div>

      <div className="flex items-center gap-2">
        <span
          aria-hidden
          style={{ background: value }}
          className="size-9 shrink-0 rounded-lg shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
        />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Hex code</span>
          <input
            value={draft}
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={typed}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                typed();
              }
            }}
            className="h-9 w-full rounded-lg border border-line bg-panel px-2.5 font-mono text-sm uppercase outline-none focus-visible:border-accent"
          />
        </label>
        {canSample && (
          <button
            type="button"
            onClick={() => void sample()}
            title="Pick a colour from the screen"
            aria-label="Pick a colour from the screen"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-soft hover:bg-hover hover:text-ink [&_svg]:size-4"
          >
            <Pipette />
          </button>
        )}
      </div>
    </>
  );
}

/** Follows the pointer across an element, giving where it is from 0 to 1 each way. */
function drag(event: PointerEvent<HTMLElement>, onMove: (x: number, y: number) => void) {
  if (event.button !== 0) return;
  const element = event.currentTarget;
  element.setPointerCapture(event.pointerId);
  element.focus();
  const move = (clientX: number, clientY: number) => {
    const box = element.getBoundingClientRect();
    onMove(clamp((clientX - box.left) / box.width), clamp((clientY - box.top) / box.height));
  };
  move(event.clientX, event.clientY);
  const onPointerMove = (moved: globalThis.PointerEvent) => move(moved.clientX, moved.clientY);
  const stop = () => {
    element.removeEventListener("pointermove", onPointerMove);
    element.removeEventListener("pointerup", stop);
    element.removeEventListener("pointercancel", stop);
  };
  element.addEventListener("pointermove", onPointerMove);
  element.addEventListener("pointerup", stop);
  element.addEventListener("pointercancel", stop);
}

/** Arrow keys move by one step, or five with Shift. */
function nudge(event: KeyboardEvent, onMove: (dx: number, dy: number) => void) {
  const step = event.shiftKey ? 5 : 1;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  onMove(...move);
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function hexToHsv(hex: string): Hsv | null {
  let digits = hex.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(digits)) digits = [...digits].map((d) => d + d).join("");
  if (!/^[0-9a-f]{6}$/.test(digits)) return null;
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(digits.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let h = 0;
  if (range > 0) {
    if (max === r) h = ((g - b) / range) % 6;
    else if (max === g) h = (b - r) / range + 2;
    else h = (r - g) / range + 4;
  }
  return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : range / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv) {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${part(5)}${part(3)}${part(1)}`;
}

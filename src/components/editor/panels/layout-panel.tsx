"use client";

import { Plus, TriangleAlert } from "lucide-react";
import { nanoid } from "nanoid";
import { useSyncExternalStore } from "react";
import type { Playback } from "@/components/player/playback";
import type { Edit, Layout } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import { placeSpan } from "@/lib/timeline";
import { cutoutTrouble, usesCutout } from "@/render/segment";
import { Section } from "../controls";
import { layoutName, LAYOUTS } from "../options";
import type { Select } from "../selection";
import type { ChangeEdit } from "../use-editor";

const PART_MS = 4000;

/** A tiny drawing of each layout, so the choice reads at a glance. */
function Diagram({ layout }: { layout: Layout }) {
  const screen = <span className="absolute inset-0 rounded-[3px] bg-soft/45" />;
  const face = (className: string) => (
    <span className={`absolute rounded-full bg-accent ${className}`} />
  );
  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-md bg-[color-mix(in_oklab,var(--accent),transparent_88%)] p-1.5">
      <span className="relative block size-full">
        {layout === "both" && (
          <>
            {screen}
            {face("right-1 bottom-1 size-[38%] max-h-[45%] aspect-square w-auto")}
          </>
        )}
        {layout === "split" && (
          <>
            <span className="absolute inset-y-0 left-0 w-[62%] rounded-[3px] bg-soft/45" />
            <span className="absolute inset-y-0 right-0 w-[34%] rounded-[3px] bg-accent" />
          </>
        )}
        {layout === "screen" && screen}
        {(layout === "cutout-left" || layout === "cutout-right") && (
          <>
            <span
              className={`absolute inset-y-[8%] w-[70%] rounded-[3px] bg-soft/45 ${layout === "cutout-left" ? "right-0" : "left-0"}`}
            />
            <svg
              viewBox="0 0 20 28"
              className={`absolute -bottom-1.5 h-[112%] text-accent ${layout === "cutout-left" ? "left-0" : "right-0 -scale-x-100"}`}
              fill="currentColor"
            >
              <circle cx="10" cy="8" r="5.2" />
              <path d="M0 28c0-8 4.4-13.5 10-13.5S20 20 20 28z" />
            </svg>
          </>
        )}
        {layout === "camera" && <span className="absolute inset-0 rounded-[3px] bg-accent" />}
      </span>
    </span>
  );
}

export function LayoutPanel({
  edit,
  change,
  playback,
  hasScreen,
  hasCamera,
  onSelect,
  durationMs,
}: {
  durationMs: number;
  edit: Edit;
  change: ChangeEdit;
  playback: Playback | undefined;
  hasScreen: boolean;
  hasCamera: boolean;
  onSelect: Select;
}) {
  const canMix = hasScreen && hasCamera;
  const trouble = useSyncExternalStore(cutoutTrouble.subscribe, cutoutTrouble.get, () => null);
  const cutoutProblem = usesCutout(edit) ? trouble : null;
  const options = LAYOUTS.filter(
    ({ value }) => canMix || value === (hasScreen ? "screen" : "camera"),
  );

  const addPart = () => {
    if (!playback) return;
    const atMs = playback.getState().timeMs;
    const place = placeSpan(edit.scenes, atMs, PART_MS, durationMs);
    if (!place) return;
    const id = nanoid(8);
    change((current) => ({
      ...current,
      scenes: [
        ...current.scenes,
        { id, ...place, layout: current.layout === "camera" ? "both" : "camera" },
      ],
    }));
    onSelect({ list: "scenes", id });
  };

  return (
    <div className="space-y-6">
      <Section title="Layout">
        <div role="radiogroup" aria-label="Layout" className="grid grid-cols-2 gap-2">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={edit.layout === option.value}
              onClick={() => change((current) => ({ ...current, layout: option.value }))}
              className="grid gap-2 rounded-xl p-2 text-left text-sm font-medium ring-1 ring-line transition-shadow hover:ring-soft/50 aria-checked:ring-2 aria-checked:ring-accent"
            >
              <Diagram layout={option.value} />
              {option.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-soft">Used for the whole video, except the parts below.</p>
        {cutoutProblem && (
          <p
            role="status"
            className="flex gap-2 rounded-xl bg-[#fff6e6] px-3 py-2.5 text-sm text-[#7a4b00] [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"
          >
            <TriangleAlert /> {cutoutProblem}
          </p>
        )}
      </Section>

      {canMix && playback && (
        <Section title="Change it for a part">
          <button
            type="button"
            onClick={addPart}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-soft/50 text-sm font-medium transition-colors hover:border-accent hover:text-accent-strong [&_svg]:size-4"
          >
            <Plus /> Add a layout change at the playhead
          </button>
          {edit.scenes.length > 0 && (
            <ul className="grid gap-1">
              {[...edit.scenes]
                .sort((a, b) => a.startMs - b.startMs)
                .map((scene) => (
                  <li key={scene.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect({ list: "scenes", id: scene.id });
                        playback.seek(scene.startMs);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-hover"
                    >
                      <span className="w-20">
                        <Diagram layout={scene.layout} />
                      </span>
                      <span className="flex-1 font-medium">{layoutName(scene.layout)}</span>
                      <span className="text-soft tabular-nums">
                        {formatTime(scene.startMs)}–{formatTime(scene.endMs)}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </Section>
      )}
    </div>
  );
}

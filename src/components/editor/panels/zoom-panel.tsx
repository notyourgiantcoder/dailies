"use client";

import { Plus, ZoomIn } from "lucide-react";
import { nanoid } from "nanoid";
import type { Playback } from "@/components/player/playback";
import type { Edit } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import { placeSpan } from "@/lib/timeline";
import { Section } from "../controls";
import type { Select } from "../selection";
import type { ChangeEdit } from "../use-editor";

const ZOOM_MS = 3000;

export function ZoomPanel({
  edit,
  change,
  playback,
  onSelect,
  durationMs,
}: {
  durationMs: number;
  edit: Edit;
  change: ChangeEdit;
  playback: Playback;
  onSelect: Select;
}) {
  const add = () => {
    const atMs = playback.getState().timeMs;
    const place = placeSpan(edit.zooms, atMs, ZOOM_MS, durationMs);
    if (!place) return;
    const id = nanoid(8);
    change((current) => ({
      ...current,
      zooms: [...current.zooms, { id, ...place, x: 0.5, y: 0.5, scale: 1.8 }],
    }));
    onSelect({ list: "zooms", id });
  };
  const zooms = [...edit.zooms].sort((a, b) => a.startMs - b.startMs);

  return (
    <Section title="Zoom">
      <button
        type="button"
        onClick={add}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-colors hover:bg-accent-strong [&_svg]:size-4"
      >
        <Plus /> Zoom in at the playhead
      </button>
      <p className="text-sm text-soft">
        Then drag the frame on the video to pick what to zoom into. You can also click the Zoom row
        of the timeline.
      </p>
      {zooms.length > 0 && (
        <ul className="grid gap-1">
          {zooms.map((zoom) => (
            <li key={zoom.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect({ list: "zooms", id: zoom.id });
                  playback.seek((zoom.startMs + zoom.endMs) / 2);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-hover [&_svg]:size-4 [&_svg]:text-accent"
              >
                <ZoomIn />
                <span className="flex-1 font-medium">{zoom.scale.toFixed(1)}× zoom</span>
                <span className="text-soft tabular-nums">
                  {formatTime(zoom.startMs)}–{formatTime(zoom.endMs)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

"use client";

import { MousePointer2, MousePointerClick, Plus, ZoomIn } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import type { Playback } from "@/components/player/playback";
import { DesktopCallout, LockBadge } from "@/components/ui/desktop-only";
import { isAutoZoom, newZoom, withAutoZooms, withoutAutoZooms } from "@/lib/auto-zoom";
import type { Edit } from "@/lib/edit";
import type { CursorTrack } from "@/lib/recording";
import { formatTime } from "@/lib/format";
import { placeSpan } from "@/lib/timeline";
import { Section, Switch } from "../controls";
import type { Select } from "../selection";
import type { ChangeEdit } from "../use-editor";

const ZOOM_MS = 3000;

export function ZoomPanel({
  edit,
  change,
  playback,
  onSelect,
  durationMs,
  cursor,
}: {
  durationMs: number;
  edit: Edit;
  change: ChangeEdit;
  playback: Playback;
  onSelect: Select;
  /** Where the pointer went, when the desktop app recorded it. */
  cursor: CursorTrack | undefined;
}) {
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [showsLock, setShowsLock] = useState(false);
  const canFollow = Boolean(cursor && cursor.length > 1);
  const isFollowing = edit.zooms.some(isAutoZoom);
  const followCursor = (isOn: boolean) => {
    if (!cursor || !canFollow) return setShowsLock(true);
    const found = isOn && withAutoZooms(edit, cursor, durationMs).zooms.some(isAutoZoom);
    setAutoNote(
      isOn && !found ? "Your cursor never stopped anywhere long enough to zoom in on." : null,
    );
    change((current) =>
      isOn ? withAutoZooms(current, cursor, durationMs) : withoutAutoZooms(current),
    );
  };
  const add = () => {
    const atMs = playback.getState().timeMs;
    const place = placeSpan(edit.zooms, atMs, ZOOM_MS, durationMs);
    if (!place) return;
    const id = nanoid(8);
    change((current) => ({
      ...current,
      zooms: [...current.zooms, newZoom({ id, ...place }, { cursor, crop: current.crop })],
    }));
    onSelect({ list: "zooms", id });
  };
  const zooms = [...edit.zooms].sort((a, b) => a.startMs - b.startMs);

  return (
    <Section title="Zoom">
      <div className="space-y-1.5 rounded-xl p-3.5 ring-1 ring-line">
        {canFollow ? (
          <Switch
            label={
              <span className="flex items-center gap-2 font-semibold [&_svg]:size-4 [&_svg]:text-accent-strong">
                <MousePointerClick /> Follow the cursor
              </span>
            }
            isOn={isFollowing}
            onChange={followCursor}
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowsLock(true)}
            className="flex w-full items-center gap-2 text-left text-sm font-semibold [&_svg]:size-4"
          >
            <MousePointerClick /> <span className="flex-1">Follow the cursor</span>
            <LockBadge />
          </button>
        )}
        <p className="text-sm text-soft">
          {autoNote ?? "Zooms in where your cursor stops, then glides along with it."}
        </p>
      </div>
      <button
        type="button"
        onClick={add}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-colors hover:bg-accent-strong [&_svg]:size-4"
      >
        <Plus /> Zoom in at the playhead
      </button>
      {showsLock &&
        (typeof window !== "undefined" && window.dailiesDesktop ? (
          <p className="rounded-xl bg-accent/10 px-3 py-2.5 text-sm">
            This take has no cursor to follow. Record your screen, a window or an area with the
            newest Blimp app, then try again.
          </p>
        ) : (
          <DesktopCallout feature="autoZoom" onClose={() => setShowsLock(false)} />
        ))}
      <p className="text-sm text-soft">
        Pick a zoom to resize it, or drag its frame on the video. You can also click the Zoom row of
        the timeline.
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
                {zoom.path ? <MousePointer2 /> : <ZoomIn />}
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

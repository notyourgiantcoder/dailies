"use client";

import { AudioWaveform, LoaderCircle, RotateCcw, Scissors, Sparkles, Trash2 } from "lucide-react";
import { nanoid } from "nanoid";
import { type ReactNode, useState } from "react";
import type { Playback } from "@/components/player/playback";
import type { Clip } from "@/lib/edit";
import { findBuffers, findSilences, type Pace, PACES } from "@/lib/silence";
import { keptShare, type Range, removeRanges, splitClip } from "@/lib/timeline";
import { isFiller, type Word } from "@/lib/words";
import { Section, Segments } from "../controls";
import type { LoudnessState } from "../use-loudness";
import type { ChangeEdit } from "../use-editor";

const PACE_OPTIONS: { value: Pace; label: string }[] = [
  { value: "natural", label: "Natural" },
  { value: "fast", label: "Fast" },
  { value: "faster", label: "Faster" },
];
/** A little room either side of a filler, so the words around it don't clip. */
const FILLER_PAD_MS = 40;

const stillThere = (clips: Clip[]) => (range: Range) => keptShare(clips, range) > 0.5;

/** Cutting, the Tella way: split at the playhead, or tidy the whole video in one click. */
export function CutPanel({
  clips,
  hasCuts,
  change,
  playback,
  words,
  loudness,
  canDeleteClip,
  onDeleteClip,
}: {
  clips: Clip[];
  hasCuts: boolean;
  change: ChangeEdit;
  playback: Playback;
  words: Word[];
  loudness: LoudnessState;
  canDeleteClip: boolean;
  onDeleteClip: () => void;
}) {
  const [pace, setPace] = useState<Pace>("natural");
  const cut = (ranges: Range[]) =>
    change((current) => ({ ...current, clips: removeRanges(clips, ranges, () => nanoid(8)) }));

  const sound = loudness.status === "ready" ? loudness.loudness : null;
  const buffers = sound ? findBuffers(sound).filter(stillThere(clips)) : [];
  const silences = sound ? findSilences(sound, PACES[pace]).filter(stillThere(clips)) : [];
  const fillers = words
    .filter(isFiller)
    .map((word) => ({ startMs: word.startMs - FILLER_PAD_MS, endMs: word.endMs + FILLER_PAD_MS }))
    .filter(stillThere(clips));

  return (
    <div className="space-y-6">
      <Section title="Cut">
        <div className="grid grid-cols-2 gap-2">
          <PanelButton
            icon={<Scissors />}
            title="Split"
            detail="At the playhead (S)"
            onClick={() => {
              const next = splitClip(clips, playback.getState().timeMs, nanoid(8));
              if (next.length > clips.length) change((current) => ({ ...current, clips: next }));
            }}
          />
          <PanelButton
            icon={<Trash2 />}
            title="Delete"
            detail={canDeleteClip ? "The selected clip" : "Select a clip first"}
            disabled={!canDeleteClip}
            onClick={onDeleteClip}
          />
        </div>
        <p className="text-sm text-soft">
          Or drag across words in the script and press Delete. Cuts can always be brought back.
        </p>
      </Section>

      <Section title="Clean up">
        {loudness.status === "working" || loudness.status === "idle" ? (
          <p className="flex items-center gap-2 text-sm text-soft">
            <LoaderCircle className="size-4 animate-spin" /> Listening for quiet parts…
          </p>
        ) : loudness.status === "failed" ? (
          <p className="text-sm text-soft">This browser couldn&rsquo;t read the sound.</p>
        ) : loudness.status === "silent" ? (
          <p className="text-sm text-soft">This video has no sound to tidy.</p>
        ) : (
          <>
            <CleanRow
              icon={<AudioWaveform />}
              title="Remove buffers"
              detail="The quiet before you start talking and after you finish."
              count={buffers.length}
              none="No quiet start or end"
              action={buffers.length > 0 ? "Remove" : undefined}
              onClick={() => cut(buffers)}
            />
            <div className="space-y-2.5">
              <CleanRow
                icon={<AudioWaveform />}
                title="Remove silences"
                detail="Pauses between sentences. Pick how tight it should feel."
                count={silences.length}
                none="No pauses this long"
                action={
                  silences.length > 0
                    ? `Remove ${silences.length} ${silences.length === 1 ? "silence" : "silences"}`
                    : undefined
                }
                onClick={() => cut(silences)}
              />
              <Segments name="Pace" options={PACE_OPTIONS} value={pace} onChange={setPace} />
            </div>
          </>
        )}
        <CleanRow
          icon={<Sparkles />}
          title="Remove filler words"
          detail={
            words.length > 0
              ? "Every um and uh, wherever it is."
              : "Needs a script. Open Script on the right to write one."
          }
          count={fillers.length}
          none={words.length > 0 ? "No ums or uhs found" : ""}
          action={
            fillers.length > 0
              ? `Remove ${fillers.length} ${fillers.length === 1 ? "filler" : "fillers"}`
              : undefined
          }
          onClick={() => cut(fillers)}
        />
      </Section>

      {hasCuts && (
        <button
          type="button"
          onClick={() => change((current) => ({ ...current, clips: [] }))}
          className="flex items-center gap-2 text-sm font-medium text-soft hover:text-ink [&_svg]:size-4"
        >
          <RotateCcw /> Bring back everything that was cut
        </button>
      )}
    </div>
  );
}

function PanelButton({
  icon,
  title,
  detail,
  disabled = false,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-start gap-1.5 rounded-xl bg-hover p-3 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--hover),var(--ink)_6%)] disabled:opacity-45 [&_svg]:size-5 [&_svg]:text-accent"
    >
      {icon}
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-soft">{detail}</span>
    </button>
  );
}

function CleanRow({
  icon,
  title,
  detail,
  count,
  none,
  action,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  count: number;
  none: string;
  action?: string;
  onClick: () => void;
}) {
  return (
    <div className="rounded-xl bg-hover p-3">
      <div className="flex items-start gap-2.5 [&>svg]:mt-0.5 [&>svg]:size-[1.125rem] [&>svg]:shrink-0 [&>svg]:text-accent">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-soft">{detail}</p>
        </div>
      </div>
      {action ? (
        <button
          type="button"
          onClick={onClick}
          className="mt-2.5 h-9 w-full rounded-lg bg-accent text-sm font-semibold text-on-accent transition-colors hover:bg-accent-strong"
        >
          {action}
        </button>
      ) : (
        none && count === 0 && <p className="mt-2 pl-7 text-xs font-medium text-soft">{none}</p>
      )}
    </div>
  );
}

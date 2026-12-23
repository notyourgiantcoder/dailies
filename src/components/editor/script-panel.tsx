"use client";

import { FileText, LoaderCircle, RotateCcw, Scissors, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Playback } from "@/components/player/playback";
import type { Clip } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { AiNotes } from "@/lib/recording";
import { keptShare, removeRanges, restoreRange } from "@/lib/timeline";
import type { Word } from "@/lib/words";
import type { ChangeEdit } from "./use-editor";

/** A pause this long starts a new paragraph. */
const PARAGRAPH_GAP_MS = 1500;

type Picked = { from: number; to: number };

/** Groups word indexes into paragraphs at long pauses. */
function paragraphsOf(words: Word[]) {
  const paragraphs: number[][] = [];
  words.forEach((word, index) => {
    const previous = words[index - 1];
    if (!previous || word.startMs - previous.endMs > PARAGRAPH_GAP_MS) paragraphs.push([]);
    paragraphs[paragraphs.length - 1].push(index);
  });
  return paragraphs;
}

/** The index of the word being said, by halving the list. */
function wordAt(words: Word[], ms: number) {
  let low = 0;
  let high = words.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (words[middle].startMs <= ms) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found >= 0 && ms < words[found].endMs + 250 ? found : -1;
}

/**
 * The transcript as an editor: click a word to jump to it, drag across words and press Delete
 * to cut them from the video. Cut words stay, crossed out, so they can be brought back.
 */
export function ScriptPanel({
  words,
  notes,
  clips,
  change,
  playback,
  onClose,
}: {
  words: Word[];
  notes: AiNotes | undefined;
  clips: Clip[];
  change: ChangeEdit;
  playback: Playback;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const dragging = useRef<{ anchor: number; moved: boolean } | null>(null);
  const spans = useRef<(HTMLSpanElement | null)[]>([]);
  const paragraphs = useMemo(() => paragraphsOf(words), [words]);
  const isCut = useMemo(() => words.map((word) => keptShare(clips, word) < 0.5), [words, clips]);

  // The word being said lights up, without redrawing the whole script every frame.
  useEffect(() => {
    let current = -1;
    return playback.onFrame((ms) => {
      const next = wordAt(words, ms);
      if (next === current) return;
      spans.current[current]?.removeAttribute("data-now");
      spans.current[next]?.setAttribute("data-now", "");
      current = next;
    });
  }, [playback, words]);

  useEffect(() => {
    const stop = () => {
      const drag = dragging.current;
      dragging.current = null;
      if (drag && !drag.moved) {
        setPicked(null);
        playback.seek(words[drag.anchor].startMs);
      }
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, [playback, words]);

  const range = picked && {
    startMs: words[picked.from].startMs,
    endMs: words[picked.to].endMs,
  };
  const pickedAreCut = picked ? isCut.slice(picked.from, picked.to + 1).every(Boolean) : false;
  const cut = () => {
    if (!range) return;
    change((current) => ({ ...current, clips: removeRanges(clips, [range], () => nanoid(8)) }));
    setPicked(null);
  };
  const restore = () => {
    if (!range) return;
    change((current) => ({ ...current, clips: restoreRange(clips, range, () => nanoid(8)) }));
    setPicked(null);
  };

  return (
    <aside aria-label="Script" className="mat relative flex min-h-0 flex-col overflow-hidden">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <FileText className="size-[1.125rem] text-accent" />
        <h2 className="flex-1 font-semibold">Script</h2>
        <button
          type="button"
          aria-label="Hide the script"
          onClick={onClose}
          className="grid size-8 place-items-center rounded-lg text-soft hover:bg-hover hover:text-ink [&_svg]:size-4"
        >
          <X />
        </button>
      </header>

      {words.length === 0 ? (
        <div className="grid flex-1 place-items-center p-6 text-center text-sm text-soft">
          <p className="grid justify-items-center gap-2">
            {notes?.status === "working" ? (
              <>
                <LoaderCircle className="size-5 animate-spin text-accent" />
                Writing the transcript…
              </>
            ) : notes?.status === "silent" ? (
              "Nobody speaks in this video."
            ) : (
              "The script comes with AI notes. Once they're ready, you can cut the video by deleting words."
            )}
          </p>
        </div>
      ) : (
        <>
          <div
            className={`hardware absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-xl p-1.5 pl-3 text-sm whitespace-nowrap shadow-lg transition-[opacity,translate] duration-200 ${picked ? "" : "pointer-events-none translate-y-2 opacity-0"}`}
          >
            <span className="pr-1 text-soft">
              {picked ? `${picked.to - picked.from + 1} words` : "Nothing picked"}
            </span>
            {pickedAreCut ? (
              <button
                type="button"
                onClick={restore}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-hover px-3 font-medium hover:bg-line [&_svg]:size-4"
              >
                <RotateCcw /> Bring back
              </button>
            ) : (
              <button
                type="button"
                onClick={cut}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 font-semibold text-on-accent hover:bg-accent-strong [&_svg]:size-4"
              >
                <Scissors /> Cut
              </button>
            )}
          </div>
          <div
            tabIndex={0}
            role="textbox"
            aria-readonly
            aria-label="Transcript. Drag across words, then press Delete to cut them."
            onKeyDown={(event) => {
              if (!picked) return;
              if (event.key === "Delete" || event.key === "Backspace") {
                event.preventDefault();
                event.stopPropagation();
                if (pickedAreCut) restore();
                else cut();
              } else if (event.key === "Escape") setPicked(null);
            }}
            className="scroll-slim min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-20 leading-7 select-none focus-visible:outline-none"
          >
            {paragraphs.map((indexes) => (
              <p key={indexes[0]}>
                <button
                  type="button"
                  onClick={() => playback.seek(words[indexes[0]].startMs)}
                  className="mr-2 rounded px-1 text-xs font-semibold text-soft tabular-nums hover:bg-hover hover:text-ink"
                >
                  {formatTime(words[indexes[0]].startMs)}
                </button>
                {indexes.map((index) => {
                  const isPicked = picked && index >= picked.from && index <= picked.to;
                  return (
                    <span key={index}>
                      <span
                        ref={(node) => {
                          spans.current[index] = node;
                        }}
                        onPointerDown={(event) => {
                          event.preventDefault();
                          (event.currentTarget.closest("[role=textbox]") as HTMLElement)?.focus();
                          if (event.shiftKey && picked) {
                            setPicked({
                              from: Math.min(picked.from, index),
                              to: Math.max(picked.to, index),
                            });
                            return;
                          }
                          dragging.current = { anchor: index, moved: false };
                        }}
                        onPointerEnter={() => {
                          const drag = dragging.current;
                          if (!drag) return;
                          drag.moved = true;
                          setPicked({
                            from: Math.min(drag.anchor, index),
                            to: Math.max(drag.anchor, index),
                          });
                        }}
                        className={`cursor-text rounded-[3px] px-px transition-colors data-now:bg-accent/20 data-now:text-accent-strong ${
                          isCut[index] ? "text-soft/60 line-through decoration-live/70" : ""
                        } ${isPicked ? "!bg-accent !text-on-accent" : "hover:bg-hover"}`}
                      >
                        {words[index].text}
                      </span>{" "}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}

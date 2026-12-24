"use client";

import {
  FileText,
  LoaderCircle,
  MicOff,
  MousePointerClick,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  TextSelect,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { nanoid } from "nanoid";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Playback } from "@/components/player/playback";
import { type Clip, MAX_SCRIPT_CHANGES, MAX_SCRIPT_TEXT } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import type { AiNotes } from "@/lib/recording";
import { keptShare, removeRanges, restoreRange } from "@/lib/timeline";
import { type ScriptWord, writeInScript } from "@/lib/script";
import type { Word } from "@/lib/words";
import type { ChangeEdit } from "./use-editor";

/** A pause this long starts a new paragraph. */
const PARAGRAPH_GAP_MS = 1500;

type Picked = { from: number; to: number };
/** The word being corrected, or the one new text goes after. */
type Writing = { index: number; kind: "correct" | "add" };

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
 * The transcript as an editor: click a word to jump to it, correct it or add text after it. Drag
 * across words and press Delete to cut them from the video. Cut words stay, crossed out, so they
 * can be brought back.
 */
export function ScriptPanel({
  words,
  notes,
  clips,
  hasSubtitles,
  change,
  playback,
  onWrite,
}: {
  words: ScriptWord[];
  notes: AiNotes | undefined;
  /** Asks for a script, when there is none or it failed. Only the owner can. */
  onWrite?: () => Promise<void>;
  clips: Clip[];
  /** Whether subtitles are on, which is where the person's own words show. */
  hasSubtitles: boolean;
  change: ChangeEdit;
  playback: Playback;
}) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [writing, setWriting] = useState<Writing | null>(null);
  const page = useRef<HTMLDivElement>(null);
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
        setPicked({ from: drag.anchor, to: drag.anchor });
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

  const single = picked && picked.from === picked.to ? picked.from : null;
  const write = (index: number, kind: Writing["kind"]) => {
    playback.pause();
    setPicked(null);
    setWriting({ index, kind });
  };
  const finish = (typed: string | null, byKeyboard: boolean) => {
    if (writing && typed !== null) {
      const word = words[writing.index];
      change((current) => {
        const script = writeInScript(current.script, word, writing.kind, typed, nanoid(8));
        return script.length > MAX_SCRIPT_CHANGES ? current : { ...current, script };
      });
    }
    setWriting(null);
    if (byKeyboard) page.current?.focus();
  };
  const hasOwnWords = words.some((word) => word.was !== undefined || word.added);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {words.length === 0 ? (
        <NoScript notes={notes} onWrite={onWrite} />
      ) : (
        <>
          <div
            className={`hardware absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-xl p-1.5 text-sm whitespace-nowrap shadow-lg transition-[opacity,translate] duration-200 ${picked ? "" : "pointer-events-none translate-y-2 opacity-0"}`}
          >
            {single === null ? (
              <span className="px-1.5 text-soft">
                {picked ? `${picked.to - picked.from + 1} words` : "Nothing picked"}
              </span>
            ) : (
              !pickedAreCut && (
                <>
                  <ToolbarButton icon={<Pencil />} onClick={() => write(single, "correct")}>
                    Edit
                  </ToolbarButton>
                  <ToolbarButton icon={<Plus />} onClick={() => write(single, "add")}>
                    {words[single].added ? "Edit added" : "Add text"}
                  </ToolbarButton>
                </>
              )
            )}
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
          {hasOwnWords && !hasSubtitles ? (
            <div className="mx-4 mt-3 flex items-center gap-3 rounded-xl bg-accent/10 py-2 pr-2 pl-3 text-sm">
              <p className="flex-1">Your words show as subtitles, and those are off.</p>
              <button
                type="button"
                onClick={() =>
                  change((current) => ({
                    ...current,
                    captions: { ...current.captions, isOn: true },
                  }))
                }
                className="h-8 shrink-0 rounded-lg bg-accent px-3 font-semibold text-on-accent hover:bg-accent-strong"
              >
                Turn on
              </button>
            </div>
          ) : (
            !hasOwnWords && (
              <p className="px-4 pt-3 text-sm text-soft">
                Tap a word to edit it or add your own text.
              </p>
            )
          )}
          <div
            ref={page}
            tabIndex={0}
            role="textbox"
            aria-readonly
            aria-label="Transcript. Click a word to edit it, or press Enter to add text after it. Drag across words, then press Delete to cut them."
            onKeyDown={(event) => {
              if (!picked) return;
              if (event.key === "Delete" || event.key === "Backspace") {
                event.preventDefault();
                event.stopPropagation();
                if (pickedAreCut) restore();
                else cut();
              } else if (event.key === "Escape") setPicked(null);
              else if (
                event.key === "Enter" &&
                event.target === event.currentTarget &&
                single !== null &&
                !pickedAreCut
              ) {
                event.preventDefault();
                write(single, "add");
              }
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
                  const word = words[index];
                  const isWriting = writing?.index === index ? writing.kind : null;
                  return (
                    <span key={index}>
                      {isWriting === "correct" ? (
                        <WordField label="Correct this word" text={word.text} onDone={finish} />
                      ) : (
                        <span
                          title={word.was === undefined ? undefined : `Heard as “${word.was}”`}
                          onDoubleClick={() => !isCut[index] && write(index, "correct")}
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
                          } ${word.was === undefined ? "" : "underline decoration-accent decoration-dotted underline-offset-4"} ${isPicked ? "!bg-accent !text-on-accent" : "hover:bg-hover"}`}
                        >
                          {word.text}
                        </span>
                      )}{" "}
                      {isWriting === "add" ? (
                        <>
                          <WordField
                            label="Your text"
                            text={word.added ?? ""}
                            onDone={finish}
                          />{" "}
                        </>
                      ) : (
                        word.added && (
                          <>
                            <button
                              type="button"
                              title="Your text. Click to change it."
                              onClick={() => write(index, "add")}
                              className={`rounded-md bg-accent/12 px-1.5 text-left font-medium text-accent-strong hover:bg-accent/20 ${isCut[index] ? "line-through opacity-50" : ""}`}
                            >
                              {word.added}
                            </button>{" "}
                          </>
                        )
                      )}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ToolbarButton({
  icon,
  onClick,
  children,
}: {
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-medium hover:bg-hover [&_svg]:size-4"
    >
      {icon} {children}
    </button>
  );
}

/** Types in the script itself. Enter or clicking away keeps it, Escape doesn't. */
function WordField({
  label,
  text: initial,
  onDone,
}: {
  label: string;
  text: string;
  /** Gets null when nothing should change. */
  onDone: (text: string | null, byKeyboard: boolean) => void;
}) {
  const [text, setText] = useState(initial);
  const isDone = useRef(false);
  const done = (value: string | null, byKeyboard: boolean) => {
    if (isDone.current) return;
    isDone.current = true;
    onDone(value === initial ? null : value, byKeyboard);
  };
  return (
    <input
      autoFocus
      aria-label={label}
      placeholder="Type, then press Enter"
      value={text}
      maxLength={MAX_SCRIPT_TEXT}
      size={Math.max(text.length, text ? 4 : 20)}
      onChange={(event) => setText(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => done(text, false)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") done(text, true);
        else if (event.key === "Escape") done(null, true);
      }}
      className="h-7 max-w-full rounded-md border border-accent bg-panel px-1.5 leading-none select-text focus-visible:outline-2 focus-visible:outline-accent/40"
    />
  );
}

/** What the panel says while there are no words: why, and what to do instead. */
function NoScript({
  notes,
  onWrite,
}: {
  notes: AiNotes | undefined;
  onWrite?: () => Promise<void>;
}) {
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = notes?.status;

  const { icon, title, body } =
    status === "working"
      ? {
          icon: <LoaderCircle className="animate-spin" />,
          title: "Writing the script…",
          body: "Blimp is listening to the video. It usually takes under a minute, and shows up here by itself.",
        }
      : status === "silent"
        ? {
            icon: <MicOff />,
            title: "Nobody speaks in this video",
            body: "There's nothing to write down, so cut it on the timeline instead.",
          }
        : status === "failed"
          ? {
              icon: <TriangleAlert />,
              title: "The script couldn't be written",
              body: "Something went wrong while listening to the video. You can still cut it on the timeline.",
            }
          : {
              icon: <FileText />,
              title: "No script for this video",
              body: onWrite
                ? "Blimp can listen to it and write down what was said. Then you can edit the video by editing the words."
                : "Its owner can have Blimp write one from what was said.",
            };

  const write = async () => {
    if (!onWrite) return;
    setIsStarting(true);
    setError(null);
    try {
      await onWrite();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="scroll-slim flex flex-1 flex-col overflow-y-auto px-6 pt-12 pb-6">
      <div className="flex flex-col items-center text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent [&_svg]:size-6">
          {icon}
        </span>
        <h3 className="mt-4 font-semibold">{title}</h3>
        <p className="mt-1.5 max-w-[30ch] text-sm text-soft">{body}</p>
        {(status === undefined || status === "failed") && onWrite && (
          <Button
            variant={status === "failed" ? "outline" : "accent"}
            className="mt-4"
            disabled={isStarting}
            onClick={write}
          >
            {isStarting ? (
              <LoaderCircle className="animate-spin" />
            ) : status === "failed" ? (
              <RotateCcw />
            ) : (
              <Sparkles />
            )}
            {isStarting
              ? "Reading the sound…"
              : status === "failed"
                ? "Try again"
                : "Write the script"}
          </Button>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-[#c4283a]">
            {error}
          </p>
        )}
      </div>

      {(status === undefined || status === "working") && (
        <div className="mt-auto pt-10">
          <p className="text-xs font-semibold tracking-wide text-soft uppercase">
            Once there&apos;s a script
          </p>
          <ol className="mt-3 grid gap-2">
            <Step icon={<MousePointerClick />}>Click a word to edit it or add your own text</Step>
            <Step icon={<TextSelect />}>Drag across words to pick them</Step>
            <Step icon={<Scissors />}>Press Delete to cut them from the video</Step>
          </ol>
        </div>
      )}
    </div>
  );
}

function Step({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-hover/60 px-3 py-2.5 text-sm">
      <span className="text-accent [&_svg]:size-4">{icon}</span>
      {children}
    </li>
  );
}

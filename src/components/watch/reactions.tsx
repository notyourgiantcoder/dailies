"use client";

import { MessageSquare, SmilePlus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MORE_REACTIONS, QUICK_REACTIONS } from "@/lib/reactions";

/** One emoji on its way up over the video. */
export type Floater = { id: number; emoji: string; x: number };

const FLOAT_MS = 1800;

/** Sends emoji up over the video, and clears each away once it has faded. */
export function useFloaters() {
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const nextId = useRef(0);
  const float = useCallback((emoji: string[]) => {
    const added = emoji.map((each) => ({
      id: nextId.current++,
      emoji: each,
      x: 12 + Math.random() * 76,
    }));
    setFloaters((current) => [...current, ...added]);
    setTimeout(
      () => setFloaters((current) => current.filter((each) => !added.includes(each))),
      FLOAT_MS,
    );
  }, []);
  return { floaters, float };
}

/** The row under the video: a few emoji, more behind +, and a way to comment. */
export function ReactionBar({
  counts,
  onReact,
  onComment,
}: {
  counts: Map<string, number>;
  /** Null when reactions are turned off. */
  onReact: ((emoji: string) => void) | null;
  /** Null when comments are turned off. */
  onComment: (() => void) | null;
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPickerOpen) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      const isOutside =
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node);
      if (isOutside) setIsPickerOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [isPickerOpen]);

  const button = (emoji: string, size = "text-2xl") => {
    const count = counts.get(emoji) ?? 0;
    return (
      <button
        key={emoji}
        type="button"
        aria-label={`React with ${emoji}${count ? `, ${count} so far` : ""}`}
        onClick={() => onReact?.(emoji)}
        className="group relative grid size-11 place-items-center rounded-xl transition-colors hover:bg-hover"
      >
        <span
          className={`${size} leading-none transition-transform duration-200 ease-(--spring) group-hover:scale-125 group-active:scale-90`}
        >
          {emoji}
        </span>
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-accent px-1 text-[0.625rem] leading-4 font-bold text-white tabular-nums">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={root}
      role="group"
      aria-label="React to this moment"
      className="relative mx-auto mt-5 flex w-fit max-w-full flex-wrap items-center justify-center gap-0.5 rounded-2xl border border-line bg-panel px-2 py-1.5 shadow-[0_8px_30px_-18px_rgb(20_22_28/0.35)]"
    >
      {onReact && (
        <>
          {QUICK_REACTIONS.map((emoji) => button(emoji))}
          <button
            type="button"
            aria-label="More reactions"
            aria-expanded={isPickerOpen}
            onClick={() => setIsPickerOpen(!isPickerOpen)}
            className="grid size-11 place-items-center rounded-xl text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-5"
          >
            <SmilePlus />
          </button>
        </>
      )}
      {onReact && onComment && <span aria-hidden className="mx-1.5 h-7 w-px bg-line" />}
      {onComment && (
        <button
          type="button"
          onClick={onComment}
          className="flex h-11 items-center gap-2 rounded-xl px-4 font-semibold transition-colors hover:bg-hover [&_svg]:size-[1.125rem]"
        >
          <MessageSquare /> Comment
        </button>
      )}
      {onReact && isPickerOpen && (
        <div
          role="dialog"
          aria-label="More reactions"
          className="step-in absolute bottom-full left-1/2 z-30 mb-2 grid -translate-x-1/2 grid-cols-6 gap-0.5 rounded-2xl border border-line bg-panel p-2 shadow-[0_24px_60px_-20px_rgb(42_29_92/0.45)]"
        >
          {MORE_REACTIONS.map((emoji) => button(emoji, "text-xl"))}
        </div>
      )}
    </div>
  );
}

/** Emoji drifting up over the video and fading, one for each reaction just made. */
export function Floaters({ floaters }: { floaters: Floater[] }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {floaters.map(({ id, emoji, x }) => (
        <span
          key={id}
          style={{ left: `${x}%` }}
          className="reaction-float absolute bottom-16 text-4xl drop-shadow-lg"
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}

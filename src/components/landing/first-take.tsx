"use client";

import { RotateCcw } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Airship } from "@/components/ui/mark";

/** The headline as it was first said. The fillers are what Studio takes out. */
const TAKE: { text: string; isFiller?: true }[] = [
  { text: "So um,", isFiller: true },
  { text: "your" },
  { text: "first" },
  { text: "take" },
  { text: "uh,", isFiller: true },
  { text: "doesn't" },
  { text: "like,", isFiller: true },
  { text: "have" },
  { text: "to" },
  { text: "be" },
  { text: "you know,", isFiller: true },
  { text: "good." },
];
const FILLERS = TAKE.flatMap((word, index) => (word.isFiller ? [index] : []));
const CLEAN = "Your first take doesn't have to be good.";

/** How long each piece takes to say. Fillers drag, as they do. */
const LENGTHS = TAKE.map(({ text, isFiller }) => (isFiller ? 620 : 190 + text.length * 32));
const TOTAL = LENGTHS.reduce((sum, ms) => sum + ms, 0);
/** The clock counts in the pace of a real take, so cutting the fillers shows. */
const clockOf = (ms: number) => `0:${String(Math.round((ms / TOTAL) * 9)).padStart(2, "0")}`;

/** Bars for one piece of the soundwave. Fillers are a flat drone, words rise and fall. */
const barsOf = (index: number) =>
  Array.from({ length: Math.round(LENGTHS[index] / 52) }, (_, bar) => {
    const wave = Math.abs(Math.sin(index * 2.7 + bar * 1.9) * Math.cos(index + bar * 0.7));
    return Math.round(TAKE[index].isFiller ? 24 + wave * 16 : 30 + wave * 70);
  });
const BARS = TAKE.map((_, index) => barsOf(index));

/** Where a cut word was, so it can drop from there. */
type Cut = { left: number; top: number };

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The last word on the page, edited in front of you. It starts as a clumsy take, a playhead runs
 * along it, and every filler it meets is cut until the sentence is clean. Tapping one does it too.
 */
export function FirstTake({ children }: { children: ReactNode }) {
  const card = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);
  const segments = useRef<(HTMLElement | null)[]>([]);
  const playhead = useRef<HTMLSpanElement>(null);
  const before = useRef<Map<number, DOMRect> | null>(null);
  const moves = useRef<Animation[]>([]);
  const [cuts, setCuts] = useState<Record<number, Cut>>({});
  const [isInView, setIsInView] = useState(false);
  const [run, setRun] = useState(0);

  const isClean = FILLERS.every((index) => cuts[index]);
  const length = TAKE.reduce((sum, _, index) => sum + (cuts[index] ? 0 : LENGTHS[index]), 0);

  /** Notes where every word is now, so the ones that stay can glide to their new place. */
  const remember = () => {
    before.current = new Map(
      words.current.flatMap((word, index) => (word ? [[index, word.getBoundingClientRect()]] : [])),
    );
  };
  const cut = useCallback((index: number) => {
    const word = words.current[index];
    if (!word) return;
    remember();
    setCuts((now) =>
      now[index] ? now : { ...now, [index]: { left: word.offsetLeft, top: word.offsetTop } },
    );
  }, []);

  useIsomorphicLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from) return;
    moves.current.forEach((move) => move.cancel());
    moves.current = [];
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    words.current.forEach((word, index) => {
      const old = from.get(index);
      if (!word || !old || cuts[index]) return;
      const now = word.getBoundingClientRect();
      const x = old.left - now.left;
      const y = old.top - now.top;
      if (Math.abs(x) + Math.abs(y) < 1) return;
      moves.current.push(
        word.animate(
          // Along a line words slide. To another line they fade over, so they never cross.
          Math.abs(y) < 4
            ? [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }]
            : [
                { opacity: 0, transform: `translateY(${Math.sign(y) * 0.25}em)` },
                { opacity: 0, transform: `translateY(${Math.sign(y) * 0.25}em)`, offset: 0.2 },
                { opacity: 1, transform: "none" },
              ],
          { duration: 520, easing: "cubic-bezier(0.16, 0.8, 0.24, 1)" },
        ),
      );
    });
  }, [cuts]);

  useEffect(() => {
    if (!card.current) return;
    const sight = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), {
      threshold: 0.55,
    });
    sight.observe(card.current);
    return () => sight.disconnect();
  }, []);

  // The playhead. It lives outside React's state, as it moves every frame.
  const at = useRef({ index: 0, ms: -900 });
  const cutNow = useRef(cuts);
  useEffect(() => {
    cutNow.current = cuts;
  }, [cuts]);
  useEffect(() => {
    if (!isInView) return;
    // People who ask for less motion get the finished sentence straight away.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (run === 0) FILLERS.forEach(cut);
      return;
    }
    const now = at.current;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      now.ms += Math.min(50, time - last);
      last = time;
      while (
        now.index < TAKE.length &&
        (cutNow.current[now.index] || now.ms >= LENGTHS[now.index])
      ) {
        now.ms = cutNow.current[now.index] ? Math.max(0, now.ms) : now.ms - LENGTHS[now.index];
        words.current[now.index]?.removeAttribute("data-now");
        now.index += 1;
        if (cutNow.current[now.index - 1]) now.ms = 0;
      }
      const isDone = now.index >= TAKE.length;
      const index = Math.min(now.index, TAKE.length - 1);
      const segment = segments.current[index];
      const part = isDone ? 1 : Math.max(0, now.ms) / LENGTHS[index];
      if (segment && playhead.current) {
        playhead.current.style.transform = `translateX(${segment.offsetLeft + segment.offsetWidth * part}px)`;
      }
      if (isDone) return;
      if (now.ms >= 0) words.current[index]?.setAttribute("data-now", "");
      if (TAKE[index].isFiller && part > 0.72) cut(index);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isInView, run, cut]);

  const again = () => {
    words.current.forEach((word) => word?.removeAttribute("data-now"));
    at.current = { index: 0, ms: -700 };
    cutNow.current = {};
    remember();
    setCuts({});
    setRun(run + 1);
  };

  return (
    <section ref={card} className="take" data-clean={isClean || undefined}>
      <div aria-hidden="true" className="take-bloom">
        <i />
        <i />
        <i />
      </div>
      <div aria-hidden="true" className="take-corners">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="take-top">
        <p aria-hidden="true" className="take-label">
          <i /> Take 1
        </p>
        <p className="take-tow">
          <Airship className="take-ship" />
          <span aria-hidden="true" className="take-rope" />
          <span className="take-banner">That&apos;s what Studio is for.</span>
        </p>
      </div>

      <h2 className="sr-only">{CLEAN}</h2>
      <div aria-hidden="true" className="take-words display">
        <div ref={page}>
          {TAKE.map(({ text, isFiller }, index) => {
            const gone = cuts[index];
            const shared = {
              ref: (node: HTMLElement | null) => {
                words.current[index] = node;
              },
            };
            return (
              <span key={index}>
                {isFiller ? (
                  <button
                    {...shared}
                    type="button"
                    tabIndex={-1}
                    disabled={Boolean(gone)}
                    onClick={() => cut(index)}
                    className="take-um"
                    data-gone={gone ? "" : undefined}
                    style={
                      {
                        "--lean": `${index % 4 === 0 ? -14 : 11}deg`,
                        ...(gone && { left: gone.left, top: gone.top }),
                      } as CSSProperties
                    }
                  >
                    {text}
                  </button>
                ) : (
                  <span {...shared} className="take-word">
                    {index === 1 && cuts[0] ? "Your" : text}
                  </span>
                )}{" "}
              </span>
            );
          })}
        </div>
      </div>

      <div aria-hidden="true" className="take-track">
        <div className="take-wave">
          {TAKE.map(({ isFiller }, index) => (
            <span
              key={index}
              ref={(node) => {
                segments.current[index] = node;
              }}
              data-um={isFiller}
              data-gone={cuts[index] ? "" : undefined}
              style={{ "--share": `${(LENGTHS[index] / TOTAL).toFixed(4)}` } as CSSProperties}
            >
              {BARS[index].map((height, bar) => (
                <i key={bar} style={{ height: `${height}%` }} />
              ))}
            </span>
          ))}
          <span ref={playhead} className="take-playhead" />
        </div>
        <span className="take-clock">{clockOf(length)}</span>
      </div>

      <div className="take-hint">
        {isClean ? (
          <button type="button" onClick={again} className="step-in">
            <RotateCcw /> Put the ums back
          </button>
        ) : (
          <p aria-hidden="true">Tap an um to cut it</p>
        )}
      </div>

      <div className="relative flex flex-wrap justify-center gap-3">{children}</div>
    </section>
  );
}

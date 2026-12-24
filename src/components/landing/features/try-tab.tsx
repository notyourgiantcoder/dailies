"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EdgeControls } from "@/components/recorder/recording-controls";
import { Dashboard, Mock, TitleBar, useInView, Wallpaper } from "./mocks";

/** How long the airship takes to glide to a side once it's let go, the same as in the app. */
const GLIDE_MS = 420;
/** The airship's middle sits this far in from the side of the screen. */
const SHIP_INSET = 48;

type Place = { side: "left" | "right"; x: number; y: number; isGliding: boolean };
type Win = "dash" | "notes";

/**
 * The desktop app's own edge tab, on a pretend desktop, for people to press, open and drag.
 * It's the same component the app shows, so it looks and moves exactly the same here.
 */
export function TryTab() {
  const [stage, isInView] = useInView<HTMLDivElement>();
  const [phase, setPhase] = useState<"recording" | "paused" | "saving">("recording");
  const [elapsedMs, setElapsedMs] = useState(161_000);
  const [focused, setFocused] = useState<Win | null>(null);
  const [news, setNews] = useState("");
  const [isTried, setIsTried] = useState(false);
  const [place, setPlace] = useState<Place>({ side: "right", x: 0, y: 0, isGliding: false });
  const pointer = useRef({ x: 0, y: 0 });
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => {
    const running = timers.current;
    return () => Object.values(running).forEach(clearTimeout);
  }, []);
  const later = (name: string, ms: number, run: () => void) => {
    clearTimeout(timers.current[name]);
    timers.current[name] = setTimeout(run, ms);
  };

  useEffect(() => {
    if (!isInView || phase !== "recording") return;
    const timer = setInterval(() => setElapsedMs((ms) => ms + 1000), 1000);
    return () => clearInterval(timer);
  }, [isInView, phase]);

  /** A voice that isn't there, for the level meter. */
  const readLevel = useCallback(() => {
    const now = performance.now();
    return 0.25 + 0.7 * Math.abs(Math.sin(now / 170) * Math.cos(now / 410));
  }, []);

  const say = (text: string) => {
    setNews(text);
    later("news", 2400, () => setNews(""));
  };
  const startOver = (text: string) => {
    say(text);
    setElapsedMs(0);
    setPhase("recording");
  };

  function onDrag({ done }: { done?: boolean }) {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    setIsTried(true);
    const x = pointer.current.x - box.left;
    const y = pointer.current.y - box.top;
    const home = place.side === "right" ? box.width - SHIP_INSET : SHIP_INSET;
    clearTimeout(timers.current.glide);
    if (!done) {
      setPlace({ ...place, x: x - home, y: y - box.height / 2, isGliding: false });
      return;
    }
    // Keep enough room above and below for the tab to open.
    const room = Math.max(0, box.height / 2 - 190);
    const landY = Math.max(-room, Math.min(room, y - box.height / 2));
    const side = x < box.width / 2 ? "left" : "right";
    const target = side === "right" ? box.width - SHIP_INSET : SHIP_INSET;
    setPlace({ ...place, x: target - home, y: landY, isGliding: true });
    later("glide", GLIDE_MS, () => setPlace({ side, x: 0, y: landY, isGliding: false }));
  }

  const follow = (event: React.PointerEvent) => {
    pointer.current = { x: event.clientX, y: event.clientY };
  };
  const windowProps = (win: Win, name: string) => ({
    type: "button" as const,
    "aria-label": `Focus the ${name} window`,
    "data-blurred": (focused && focused !== win) || undefined,
    onClick: () => {
      setIsTried(true);
      setFocused(win);
    },
  });

  return (
    <div
      ref={stage}
      className="fx-try"
      data-focus={focused ?? undefined}
      onPointerMoveCapture={follow}
      onPointerUpCapture={follow}
    >
      <Wallpaper picture="peaks" />
      <div className="fx-try-desk">
        <button {...windowProps("notes", "notes")} className="fx-win fx-try-notes">
          <TitleBar title="Notes" />
          <span className="fx-try-notes-body">
            <b>Q4 walkthrough</b>
            <span>Start on the revenue view</span>
            <span>Why November jumped</span>
            <span>Brightline, signed on the 14th</span>
            <span>What we watch in January</span>
          </span>
        </button>
        <button {...windowProps("dash", "dashboard")} className="fx-win fx-try-dash">
          <TitleBar title="Ledgerly — Revenue" />
          <Mock>
            <Dashboard />
          </Mock>
        </button>
      </div>

      <p className="fx-try-news" role="status" data-shown={news ? true : undefined}>
        {news}
      </p>
      <p className="fx-try-hint" data-gone={isTried || undefined} aria-hidden>
        <span className="is-mouse">Bring your pointer here</span>
        <span className="is-touch">Tap here</span>
        <svg viewBox="0 0 90 50">
          <path d="M4 12C22 44 54 46 82 28" />
          <path d="M66 24l17 3-7 15" />
        </svg>
      </p>

      <div
        className="fx-try-float"
        data-gliding={place.isGliding || undefined}
        style={{ transform: `translate3d(${place.x}px, ${place.y}px, 0)` }}
        onPointerEnter={() => later("tried", 500, () => setIsTried(true))}
      >
        <EdgeControls
          side={place.side}
          onDrag={onDrag}
          state={{ phase }}
          elapsedMs={elapsedMs}
          recordingId={null}
          camera={undefined}
          readLevel={readLevel}
          onPause={() => setPhase("paused")}
          onResume={() => setPhase("recording")}
          onStop={() => {
            setPhase("saving");
            say("Saved. The link is ready to paste.");
            later("saving", 1800, () => {
              setElapsedMs(0);
              setPhase("recording");
            });
          }}
          onRestart={() => startOver("Starting the take again.")}
          onDiscard={() => startOver("Take deleted.")}
          onRetry={() => setPhase("recording")}
          focus={{
            isOn: focused !== null,
            onToggle: () => setFocused((current) => (current ? null : "dash")),
            shortcut: "Win ⇧ click",
          }}
        />
      </div>
    </div>
  );
}

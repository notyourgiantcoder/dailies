"use client";

import {
  AArrowDown,
  AArrowUp,
  ArrowUpToLine,
  ClipboardPaste,
  Minus,
  Play,
  Plus,
  Settings,
  Square,
  X,
} from "lucide-react";
import {
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { DesktopBridge, DesktopState } from "@/lib/desktop";
import { STORAGE_NAME } from "@/lib/storage-name";

const TEXT_KEY = `${STORAGE_NAME}:notes`;
const LOOK_KEY = `${STORAGE_NAME}:notes-look`;
const SIZES = [16, 19, 22, 26, 31, 37, 44];
/** How long each line stays, in seconds. Six or seven words take about two and a half to say. */
const SECONDS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10];
const LINE_HEIGHT = 1.4;
/** Space above the first line, in lines, so lines fade out after they're read. */
const LEAD = 0.6;

type Look = { size: number; seconds: number; isClear: boolean; rollsWithRecording: boolean };
const DEFAULT_LOOK: Look = { size: 26, seconds: 2.5, isClear: false, rollsWithRecording: true };

function read<T>(key: string, parse: (saved: string) => T, fallback: T) {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : parse(saved);
  } catch {
    return fallback;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked or full. The notes stay until the window closes.
  }
}

/** The choice before or after this one, staying inside the list. */
function stepped(choices: number[], current: number, by: 1 | -1) {
  const at = choices.indexOf(current);
  return choices[Math.min(choices.length - 1, Math.max(0, at + by))];
}

/**
 * A teleprompter on see-through glass, at the top of the screen where the camera is. The arrows
 * mark the line to read. The desktop app keeps it above every window and out of the video.
 */
export function NotesWindow({ desktop }: { desktop: DesktopBridge }) {
  // Only the desktop app draws this, never the server, so it can read what was saved at once.
  const [text, setText] = useState(() => read(TEXT_KEY, String, ""));
  const [look, setLook] = useState<Look>(() =>
    read(LOOK_KEY, (saved) => ({ ...DEFAULT_LOOK, ...JSON.parse(saved) }), DEFAULT_LOOK),
  );
  const [isRolling, setIsRolling] = useState(false);
  const [showsSettings, setShowsSettings] = useState(false);
  const page = useRef<HTMLTextAreaElement>(null);
  const { size, seconds, isClear, rollsWithRecording } = look;
  const linePx = size * LINE_HEIGHT;
  const isEmpty = !text.trim();
  const toTop = useCallback(() => page.current?.scrollTo({ top: 0 }), []);

  const changeText = (next: string) => {
    setText(next);
    write(TEXT_KEY, next);
    // A script pasted into empty notes leaves the cursor at its end. Reading starts at the top.
    if (isEmpty && next.includes("\n")) requestAnimationFrame(toTop);
  };
  const changeLook = (changes: Partial<Look>) => {
    const next = { ...look, ...changes };
    setLook(next);
    write(LOOK_KEY, JSON.stringify(next));
  };

  const startOrStop = () => {
    const area = page.current;
    // At the end already: start over.
    if (!isRolling && area && area.scrollTop >= area.scrollHeight - area.clientHeight - 2) toTop();
    setShowsSettings(false);
    setIsRolling(!isRolling);
  };

  // It starts, waits and stops with the recording, so nobody has to press Start twice.
  const phase = useRef<DesktopState["phase"]>("idle");
  useEffect(
    () =>
      desktop.onState((state) => {
        const before = phase.current;
        phase.current = state.phase;
        if (before === state.phase || !rollsWithRecording) return;
        if (state.phase === "countdown") toTop();
        setIsRolling(state.phase === "recording");
      }),
    [desktop, rollsWithRecording, toTop],
  );

  const pixelsPerMs = linePx / (seconds * 1000);
  useEffect(() => {
    if (!isRolling) return;
    let request = 0;
    let lastAt = performance.now();
    let place = page.current?.scrollTop ?? 0;
    const roll = (now: number) => {
      const area = page.current;
      if (!area) return;
      // Scrolled by hand: carry on from there.
      if (Math.abs(area.scrollTop - place) > 2) place = area.scrollTop;
      place += (now - lastAt) * pixelsPerMs;
      lastAt = now;
      area.scrollTop = place;
      if (place >= area.scrollHeight - area.clientHeight) setIsRolling(false);
      else request = requestAnimationFrame(roll);
    };
    request = requestAnimationFrame(roll);
    return () => cancelAnimationFrame(request);
  }, [isRolling, pixelsPerMs]);

  const paste = async () => {
    const copied = await navigator.clipboard.readText().catch(() => "");
    if (copied) changeText(isEmpty ? copied : `${text.trimEnd()}\n\n${copied}`);
  };

  // Out of the way while you read. The pointer brings them back.
  const quiet = `transition-opacity duration-300 ${
    isRolling ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100" : ""
  }`;

  return (
    <div
      className={`group relative flex h-dvh flex-col overflow-hidden rounded-[1.75rem] text-white select-none ${
        isClear ? "bg-black/35" : "notes-glass"
      }`}
    >
      <header className="flex h-12 shrink-0 items-center gap-1.5 px-3 pt-1 [-webkit-app-region:drag]">
        <button
          type="button"
          disabled={isEmpty}
          onClick={startOrStop}
          className={`flex h-8 items-center gap-1.5 rounded-full pr-3.5 pl-3 text-sm font-semibold transition-[background-color,color,opacity] [-webkit-app-region:no-drag] disabled:opacity-40 [&_svg]:size-3 [&_svg]:fill-current ${
            isRolling ? "bg-white/20 text-white hover:bg-white/30" : "bg-[#a9e43f] text-[#15161a]"
          }`}
        >
          {isRolling ? <Square /> : <Play />}
          {isRolling ? "Stop" : "Start"}
        </button>
        <div
          role="group"
          aria-label="Seconds for each line"
          title="Seconds for each line. Fewer is faster."
          className={`flex h-8 items-center rounded-full bg-white/10 [-webkit-app-region:no-drag] ${quiet}`}
        >
          <Tool
            label="Faster"
            disabled={seconds <= SECONDS[0]}
            onClick={() => changeLook({ seconds: stepped(SECONDS, seconds, -1) })}
          >
            <Minus />
          </Tool>
          <span
            aria-live="polite"
            className="min-w-11 text-center text-sm font-semibold tabular-nums"
          >
            {seconds}s<span className="sr-only"> for each line</span>
          </span>
          <Tool
            label="Slower"
            disabled={seconds >= SECONDS[SECONDS.length - 1]}
            onClick={() => changeLook({ seconds: stepped(SECONDS, seconds, 1) })}
          >
            <Plus />
          </Tool>
        </div>
        <span className="flex-1" />
        <div className={`flex items-center ${quiet}`}>
          <Tool label="Back to the top" disabled={isEmpty} onClick={toTop}>
            <ArrowUpToLine />
          </Tool>
          <Tool
            label="Notes settings"
            aria-expanded={showsSettings}
            onClick={() => setShowsSettings(!showsSettings)}
          >
            <Settings />
          </Tool>
          <Tool label="Close the notes" onClick={() => desktop.hide()}>
            <X />
          </Tool>
        </div>
      </header>

      {showsSettings && (
        <div className="absolute inset-x-3 top-12 z-10 flex items-center gap-1 rounded-2xl bg-[#343634]/95 p-1 shadow-lg">
          <Tool
            label="Smaller words"
            disabled={size <= SIZES[0]}
            onClick={() => changeLook({ size: stepped(SIZES, size, -1) })}
          >
            <AArrowDown />
          </Tool>
          <Tool
            label="Bigger words"
            disabled={size >= SIZES[SIZES.length - 1]}
            onClick={() => changeLook({ size: stepped(SIZES, size, 1) })}
          >
            <AArrowUp />
          </Tool>
          <Tool label="Paste" onClick={() => void paste()}>
            <ClipboardPaste />
          </Tool>
          <span className="flex-1" />
          <Toggle isOn={isClear} onClick={() => changeLook({ isClear: !isClear })}>
            Clear
          </Toggle>
          <Toggle
            isOn={rollsWithRecording}
            onClick={() => changeLook({ rollsWithRecording: !rollsWithRecording })}
          >
            Start with recording
          </Toggle>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <textarea
          ref={page}
          value={text}
          onChange={(event) => changeText(event.target.value)}
          aria-label="Your notes"
          placeholder="Type or paste what you want to say"
          spellCheck={false}
          style={{
            fontSize: size,
            lineHeight: LINE_HEIGHT,
            paddingTop: linePx * LEAD,
            // Room for the last line to reach the arrows. 4.5rem is the rows above and below.
            paddingBottom: `max(0px, calc(100vh - 4.5rem - ${linePx * (LEAD + 1)}px))`,
            maskImage: `linear-gradient(transparent, #000 ${linePx * LEAD}px, #000 calc(100% - ${linePx}px), transparent)`,
          }}
          className="size-full resize-none bg-transparent px-9 text-center font-medium outline-none select-text [scrollbar-width:none] [text-shadow:0_1px_3px_rgb(0_0_0/0.65),0_0_14px_rgb(0_0_0/0.35)] placeholder:text-white/60"
        />
        {!isEmpty && (
          <div
            aria-hidden
            style={{ top: linePx * (LEAD + 0.5) }}
            className="pointer-events-none absolute inset-x-3 flex -translate-y-1/2 justify-between text-[#c5f06f]"
          >
            <span className="border-y-[5px] border-l-[8px] border-y-transparent border-l-current" />
            <span className="border-y-[5px] border-r-[8px] border-y-transparent border-r-current" />
          </div>
        )}
        {isEmpty && (
          <button
            type="button"
            onClick={() => void paste()}
            className="absolute bottom-6 left-1/2 flex h-9 -translate-x-1/2 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold transition-colors hover:bg-white/25 [&_svg]:size-4"
          >
            <ClipboardPaste /> Paste your script
          </button>
        )}
      </div>

      <footer
        className={`flex h-6 shrink-0 items-start justify-center text-[0.6875rem] font-medium text-white/65 [-webkit-app-region:drag] ${quiet}`}
      >
        {desktop.platform === "linux"
          ? "Linux can't leave this out of the video"
          : "Only you see this"}
      </footer>
      <SizeGrip desktop={desktop} className={quiet} />
    </div>
  );
}

/** The corner to pull. See-through windows can't be sized by their edges, so the app does it. */
function SizeGrip({ desktop, className }: { desktop: DesktopBridge; className: string }) {
  const from = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { screenX: x, screenY: y } = event;
    from.current = { x, y, width: window.innerWidth, height: window.innerHeight };
  };
  const onPointerMove = ({ screenX, screenY }: ReactPointerEvent) => {
    const start = from.current;
    if (!start) return;
    desktop.sizeNotes?.({
      width: start.width + screenX - start.x,
      height: start.height + screenY - start.y,
    });
  };
  const letGo = () => (from.current = null);
  return (
    <div
      title="Pull to change the size"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      className={`absolute right-0 bottom-0 grid size-8 cursor-nwse-resize touch-none place-items-center text-white/60 [-webkit-app-region:no-drag] ${className}`}
    >
      <svg viewBox="0 0 12 12" aria-hidden className="size-3">
        <path
          d="M11 3 3 11M11 8 8 11"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function Tool({ label, ...rest }: { label: string } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="grid size-8 shrink-0 place-items-center rounded-full text-white/85 transition-colors [-webkit-app-region:no-drag] hover:bg-white/15 hover:text-white disabled:opacity-35 aria-expanded:bg-white/15 [&_svg]:size-4"
      {...rest}
    />
  );
}

function Toggle({ isOn, ...rest }: { isOn: boolean } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      className="h-8 rounded-full px-3 text-xs font-semibold text-white/75 transition-colors hover:bg-white/10 aria-checked:bg-[#a9e43f] aria-checked:text-[#15161a]"
      {...rest}
    />
  );
}

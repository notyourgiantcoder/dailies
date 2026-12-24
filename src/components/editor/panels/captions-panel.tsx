"use client";

import { Captions as CaptionsIcon, LoaderCircle } from "lucide-react";
import { CAPTION_STYLES, type CaptionStyle, type Edit } from "@/lib/edit";
import type { AiNotes } from "@/lib/recording";
import { Section, Segments, Slider, Switch } from "../controls";
import type { ChangeEdit } from "../use-editor";

const STYLE_NAMES: Record<CaptionStyle, string> = {
  clean: "Clean",
  boxed: "Boxed",
  highlight: "Karaoke",
  bold: "Bold",
};
const COLORS = ["#ffd60a", "#30d158", "#64d2ff", "#ff6482", "#a48bff"];

/** How each style looks, drawn with CSS on a dark stand-in for the video. */
function Sample({ style, color }: { style: CaptionStyle; color: string }) {
  const word = (text: string, isNow = false) => (
    <span style={isNow && (style === "highlight" || style === "bold") ? { color } : undefined}>
      {style === "bold" ? text.toUpperCase() : text}
    </span>
  );
  return (
    <span className="grid h-16 place-items-center rounded-lg bg-[linear-gradient(135deg,#3a3550,#16141d)] px-2">
      <span
        className={`rounded-md px-1.5 py-0.5 text-center text-[0.8125rem] leading-tight text-white ${
          style === "boxed" || style === "highlight" ? "bg-black/70" : ""
        } ${style === "clean" ? "[text-shadow:0_1px_4px_rgb(0_0_0/0.8)]" : ""} ${
          style === "bold"
            ? "font-extrabold [-webkit-text-stroke:3px_#000] [paint-order:stroke]"
            : "font-semibold"
        }`}
      >
        {word("Hello")} {word("there", true)}
      </span>
    </span>
  );
}

export function CaptionsPanel({
  edit: { captions },
  change,
  notes,
  hasWords,
}: {
  edit: Edit;
  change: ChangeEdit;
  notes: AiNotes | undefined;
  hasWords: boolean;
}) {
  const set = (changes: Partial<Edit["captions"]>) =>
    change((current) => ({ ...current, captions: { ...current.captions, ...changes } }));

  if (!hasWords) {
    return (
      <Section title="Subtitles">
        <div className="grid justify-items-center gap-2 rounded-xl bg-hover px-4 py-6 text-center text-sm text-soft [&_svg]:size-6">
          {notes?.status === "working" ? (
            <>
              <LoaderCircle className="animate-spin text-accent" />
              Writing the transcript. Subtitles will be ready in a moment.
            </>
          ) : (
            <>
              <CaptionsIcon className="text-accent" />
              Subtitles are made from the script. Open Script on the right and press Write the
              script.
              {notes?.status === "silent" && " Nobody speaks in this video."}
            </>
          )}
        </div>
      </Section>
    );
  }

  return (
    <div className="space-y-6">
      <Section title="Subtitles">
        <Switch label="Show subtitles" isOn={captions.isOn} onChange={(isOn) => set({ isOn })} />
        <p className="text-sm text-soft">
          Drawn onto the video for everyone who watches, and into exports.
        </p>
      </Section>
      {captions.isOn && (
        <>
          <Section title="Style">
            <div role="radiogroup" aria-label="Subtitle style" className="grid grid-cols-2 gap-2">
              {CAPTION_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  role="radio"
                  aria-checked={captions.style === style}
                  onClick={() => set({ style })}
                  className="grid gap-1.5 rounded-xl p-1.5 text-sm font-medium ring-1 ring-line transition-shadow hover:ring-soft/50 aria-checked:ring-2 aria-checked:ring-accent"
                >
                  <Sample style={style} color={captions.color} />
                  {STYLE_NAMES[style]}
                </button>
              ))}
            </div>
            {(captions.style === "highlight" || captions.style === "bold") && (
              <div className="flex items-center justify-between gap-3 text-sm">
                Word being said
                <div role="radiogroup" aria-label="Highlight colour" className="flex gap-1.5">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={captions.color === color}
                      aria-label={color}
                      onClick={() => set({ color })}
                      style={{ background: color }}
                      className="size-6 rounded-full ring-offset-2 ring-offset-panel aria-checked:ring-2 aria-checked:ring-ink"
                    />
                  ))}
                </div>
              </div>
            )}
          </Section>
          <Section title="Place">
            <Segments
              name="Subtitle position"
              options={[
                { value: "bottom", label: "Bottom" },
                { value: "top", label: "Top" },
              ]}
              value={captions.position}
              onChange={(position) => set({ position })}
            />
            <Slider
              label="Size"
              min={0.6}
              max={1.6}
              value={captions.size}
              onChange={(size) => set({ size })}
              format={(size) => `${Math.round(size * 100)}%`}
            />
          </Section>
        </>
      )}
    </div>
  );
}

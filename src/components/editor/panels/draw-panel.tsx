"use client";

import { MousePointer2 } from "lucide-react";
import type { ReactNode } from "react";
import type { MarkType } from "@/lib/edit";
import { Section } from "../controls";
import { MARKS } from "../options";

/** The drawing tools, as a grid with names. Drawn marks appear on the timeline. */
export function DrawPanel({
  tool,
  onTool,
  isScreenshot = false,
}: {
  tool: MarkType | null;
  onTool: (tool: MarkType | null) => void;
  /** Screenshots pick tools from the keyboard too, so the keys are shown. */
  isScreenshot?: boolean;
}) {
  return (
    <Section title="Draw">
      <div role="toolbar" aria-label="Draw on the picture" className="grid grid-cols-2 gap-2">
        <Tool
          label="Select"
          shortcut={isScreenshot ? "v" : undefined}
          isOn={!tool}
          onClick={() => onTool(null)}
        >
          <MousePointer2 />
        </Tool>
        {MARKS.map(({ value, label, icon, key }) => (
          <Tool
            key={value}
            label={label}
            shortcut={isScreenshot ? key : undefined}
            isOn={tool === value}
            onClick={() => onTool(value)}
          >
            {icon}
          </Tool>
        ))}
      </div>
      <p className="text-sm text-soft">
        {isScreenshot
          ? "Pick a tool, then drag on the picture. Click to place text and numbered steps. The pen, highlighter and steps stay picked until you press Esc."
          : "Pick a tool, then drag on the video. Arrows and boxes point things out; blur and pixelate hide them."}
      </p>
    </Section>
  );
}

function Tool({
  label,
  shortcut,
  isOn,
  onClick,
  children,
}: {
  label: string;
  shortcut?: string;
  isOn: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={shortcut ? `${label} (${shortcut.toUpperCase()})` : label}
      aria-pressed={isOn}
      onClick={onClick}
      className="flex h-11 items-center gap-2.5 rounded-xl bg-hover px-3 text-sm font-medium transition-colors hover:bg-[color-mix(in_oklab,var(--hover),var(--ink)_6%)] aria-pressed:bg-accent aria-pressed:text-on-accent [&_svg]:size-[1.125rem]"
    >
      {children}
      <span className="flex-1 truncate text-left">{label}</span>
      {shortcut && (
        <kbd className="font-sans text-[0.6875rem] font-semibold uppercase opacity-50">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}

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
}: {
  tool: MarkType | null;
  onTool: (tool: MarkType | null) => void;
}) {
  return (
    <Section title="Draw">
      <div role="toolbar" aria-label="Draw on the picture" className="grid grid-cols-2 gap-2">
        <Tool label="Select" isOn={!tool} onClick={() => onTool(null)}>
          <MousePointer2 />
        </Tool>
        {MARKS.map(({ value, label, icon }) => (
          <Tool key={value} label={label} isOn={tool === value} onClick={() => onTool(value)}>
            {icon}
          </Tool>
        ))}
      </div>
      <p className="text-sm text-soft">
        Pick a tool, then drag on the video. Arrows and boxes point things out; blur and pixelate
        hide them.
      </p>
    </Section>
  );
}

function Tool({
  label,
  isOn,
  onClick,
  children,
}: {
  label: string;
  isOn: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isOn}
      onClick={onClick}
      className="flex h-11 items-center gap-2.5 rounded-xl bg-hover px-3 text-sm font-medium transition-colors hover:bg-[color-mix(in_oklab,var(--hover),var(--ink)_6%)] aria-pressed:bg-accent aria-pressed:text-on-accent [&_svg]:size-[1.125rem]"
    >
      {children}
      {label}
    </button>
  );
}

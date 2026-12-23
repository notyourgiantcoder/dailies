import { Check, Pipette } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { COLORS } from "@/lib/backdrops";

/** The small set of controls every panel is built from. */

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-line pt-5 first:border-0 first:pt-0">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

const asPercent = (value: number, min: number, max: number) =>
  `${Math.round(((value - min) / (max - min)) * 100)}%`;

export function Slider({
  label,
  min = 0,
  max = 1,
  value,
  onChange,
  format,
}: {
  label: string;
  min?: number;
  max?: number;
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <label className="grid grid-cols-[6rem_1fr_2.75rem] items-center gap-2 text-sm">
      {label}
      <input
        type="range"
        className="range"
        style={{ "--fill": asPercent(value, min, max) } as CSSProperties}
        min={min}
        max={max}
        step={(max - min) / 100}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <span className="text-right text-soft tabular-nums">
        {format ? format(value) : asPercent(value, min, max)}
      </span>
    </label>
  );
}

export function Switch({
  label,
  isOn,
  onChange,
}: {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => onChange(!isOn)}
      className="group flex w-full items-center justify-between gap-3 text-left text-sm"
    >
      {label}
      <span className="h-6 w-10 shrink-0 rounded-full bg-line p-[3px] transition-colors group-aria-checked:bg-accent">
        <span className="block size-[1.125rem] rounded-full bg-white shadow-sm transition-transform duration-300 ease-(--settle) group-aria-checked:translate-x-4" />
      </span>
    </button>
  );
}

/** A row of words where exactly one is picked. */
export function Segments<T extends string | number>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-1 rounded-xl bg-hover p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-8 flex-1 rounded-lg px-1.5 text-sm font-medium transition-colors hover:bg-hover aria-checked:bg-panel aria-checked:text-accent-strong aria-checked:shadow-sm"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const isOwn = !COLORS.includes(value);
  const swatch =
    "relative grid aspect-square place-items-center rounded-lg ring-1 ring-black/10 ring-inset transition-transform hover:scale-105 aria-checked:outline-[2.5px] aria-checked:outline-offset-2 aria-checked:outline-accent aria-checked:outline-solid";
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-6 gap-2.5">
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={color === value}
          aria-label={color}
          style={{ background: color }}
          onClick={() => onChange(color)}
          className={swatch}
        />
      ))}
      <label
        role="radio"
        aria-checked={isOwn}
        title="Pick any colour"
        style={{ background: isOwn ? value : undefined }}
        className={`${swatch} col-span-2 !aspect-auto cursor-pointer bg-hover`}
      >
        {isOwn ? (
          <Check className="size-4 text-white mix-blend-difference" />
        ) : (
          <Pipette className="size-4" />
        )}
        <input
          type="color"
          aria-label={`${name}, any colour`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

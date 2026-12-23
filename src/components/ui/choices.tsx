import type { ReactNode } from "react";

export type Option<T> = { value: T; label: string; icon: ReactNode };

/** A row of icon buttons where exactly one is picked. */
export function Choices<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: Option<T>[];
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
          data-demo={option.value}
          aria-checked={option.value === value}
          aria-label={option.label}
          title={option.label}
          onClick={() => onChange(option.value)}
          className="flex h-9 min-w-11 flex-1 items-center justify-center rounded-lg transition-colors hover:bg-hover aria-checked:bg-accent aria-checked:text-on-accent [&_svg]:size-5"
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}

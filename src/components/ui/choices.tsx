import type { ReactNode } from "react";

export type Option<T> = { value: T; label: string; icon: ReactNode };

/** A row of icon buttons where exactly one is picked. */
export function Choices<T extends string>({
  name,
  options,
  value,
  onChange,
  columns,
}: {
  name: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Wraps into a grid, for more options than fit in one row. */
  columns?: number;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      className={`${columns ? "grid" : "flex"} gap-1 rounded-xl bg-hover p-1`}
    >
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
          className="flex h-9 min-w-9 flex-1 items-center justify-center rounded-lg transition-colors hover:bg-hover aria-checked:bg-accent aria-checked:text-on-accent [&_svg]:size-5"
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}

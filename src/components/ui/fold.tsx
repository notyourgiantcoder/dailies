"use client";

import { X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Option } from "./choices";

/** Long enough to see your choice land before the options fold away. */
const FOLD_AFTER_MS = 650;

/** Keeps at most one tool unfolded. */
export function useFold() {
  const [openId, setOpenId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const open = useCallback((id: string | null) => {
    clearTimeout(timer.current);
    setOpenId(id);
  }, []);
  const foldSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenId(null), FOLD_AFTER_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return { openId, open, foldSoon };
}

export type FoldState = ReturnType<typeof useFold>;

/**
 * One tool in a toolbar. Pressing it turns its icon into a cross and slides its
 * contents out beside it, inside the same bar.
 */
export function Fold({
  id,
  label,
  icon,
  fold,
  children,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  fold: FoldState;
  children: ReactNode;
}) {
  const isOpen = fold.openId === id;
  return (
    <div
      data-open={isOpen}
      onKeyDown={(event) => event.key === "Escape" && fold.open(null)}
      className="fold flex rounded-xl"
    >
      <button
        type="button"
        data-demo={`tool-${id}`}
        aria-expanded={isOpen}
        aria-label={isOpen ? `Close ${label.toLowerCase()}` : label}
        title={label}
        onClick={() => fold.open(isOpen ? null : id)}
        className="relative grid size-10 shrink-0 place-items-center rounded-xl transition-colors hover:bg-hover [&_svg]:size-5"
      >
        <span className="fold-icon col-start-1 row-start-1">{icon}</span>
        <X className="fold-cross col-start-1 row-start-1" />
        <span className="fold-corner" />
      </button>
      <div inert={!isOpen} className="fold-tray">
        <div className="min-w-0 overflow-hidden">
          <div className="flex w-max">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** A folding tool for picking one of several options, with a marker that slides between them. */
export function FoldChoices<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  fold,
}: {
  id: string;
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  fold: FoldState;
}) {
  const index = options.findIndex((option) => option.value === value);
  return (
    <Fold id={id} label={label} icon={options[index]?.icon} fold={fold}>
      <div role="radiogroup" aria-label={label} className="relative flex">
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${index * 100}%)` }}
          className="fold-marker"
        />
        {options.map((option, position) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            data-demo={option.value}
            aria-checked={option.value === value}
            aria-label={option.label}
            title={option.label}
            style={{ transitionDelay: `${position * 28}ms` }}
            onClick={() => {
              onChange(option.value);
              fold.foldSoon();
            }}
            className="fold-option relative grid h-10 w-10 place-items-center text-soft hover:text-ink aria-checked:text-on-accent max-sm:w-[1.875rem] [&_svg]:size-5"
          >
            {option.icon}
          </button>
        ))}
      </div>
    </Fold>
  );
}

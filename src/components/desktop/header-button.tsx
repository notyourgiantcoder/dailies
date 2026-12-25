import type { ReactNode } from "react";

/** A small round button in the launcher's title row. */
export function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-[1.0625rem]"
    >
      {children}
    </button>
  );
}

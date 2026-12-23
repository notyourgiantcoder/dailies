import Link from "next/link";
import type { ComponentProps } from "react";

const BASE =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[0.7rem] px-4 text-[0.9375rem] font-medium transition-[background-color,transform] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.125rem]";

const VARIANTS = {
  solid: "bg-ink text-panel hover:bg-[color-mix(in_oklab,var(--ink),var(--accent)_35%)]",
  quiet: "hover:bg-hover",
  outline:
    "bg-panel ring-1 ring-line ring-inset hover:bg-[color-mix(in_oklab,var(--panel),var(--ink)_6%)]",
  accent: "bg-accent text-on-accent hover:bg-accent-strong",
};

type Variant = keyof typeof VARIANTS;

export function Button({
  variant = "quiet",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button type="button" className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />
  );
}

export function ButtonLink({
  variant = "quiet",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}

/** A round button showing only an icon. The label is read aloud and shown on hover. */
export function IconButton({
  label,
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-[0.7rem] transition-colors hover:bg-hover disabled:opacity-40 [&_svg]:size-5 ${className}`}
      {...props}
    />
  );
}

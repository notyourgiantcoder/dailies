import type { ReactNode } from "react";

/** The page's section heading: a heavy line, then a quiet one. Needs `fx` around it. */
export function Heading({
  eyebrow,
  title,
  quiet,
  children,
  id,
}: {
  eyebrow: string;
  title: ReactNode;
  quiet: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <header className="fx-heading">
      <p className="fx-eyebrow">{eyebrow}</p>
      <h2 id={id} className="scroll-mt-28">
        <span>{title}</span>
        <span className="fx-quiet">{quiet}</span>
      </h2>
      {children && <p className="fx-lede">{children}</p>}
    </header>
  );
}

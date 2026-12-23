import type { CSSProperties } from "react";

/** Text that sharpens word by word, like a lens pulling focus. */
export function FocusText({ children, startMs = 0 }: { children: string; startMs?: number }) {
  return children.split(" ").map((word, index) => (
    <span key={index}>
      <span className="focus-in inline-block" style={delay(startMs + index * 90)}>
        {word}
      </span>{" "}
    </span>
  ));
}

export const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

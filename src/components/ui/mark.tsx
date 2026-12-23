/** The logo: a screen, with the camera already moved off its corner. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="1" y="4" width="25" height="19" rx="5" fill="var(--ink)" />
      <circle
        className="mark-dot"
        cx="23"
        cy="21"
        r="8.5"
        fill="var(--accent)"
        stroke="var(--panel)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

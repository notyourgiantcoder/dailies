/** The logo: a blimp, carrying the camera bubble as its cabin. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        fill="var(--ink)"
        d="M1 3.5h4.2L12 9 5 12l7 3-6.8 5.5H1L3 12ZM3 12C8.5 6.5 14 4 20 4c6.5 0 11 3.6 11 8s-4.5 8-11 8C14 20 8.5 17.5 3 12Z"
      />
      <circle
        className="mark-dot"
        cx="20"
        cy="24"
        r="5"
        fill="var(--accent)"
        stroke="var(--panel)"
        strokeWidth="2"
      />
    </svg>
  );
}

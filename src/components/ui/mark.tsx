/** The geometry of the logo, shared with the favicon and the desktop icon. */
export const BLIMP = {
  viewBox: "0 -7 58 58",
  fins: "M0.2 0.2H8.6L21 11.6V23.4L8.6 34.8H0.2L4.4 17.5Z",
  body: "M1 17.5C9.4 7.6 21.4 1.3 33.6 1.3C46.6 1.3 56.6 7.6 56.6 17.5C56.6 24.8 52.2 29.6 45.1 31.7C44.4 29.6 42.8 28.3 40.4 28.3H26.9C24.5 28.3 22.9 29.6 22.3 31.7C14.2 29.6 6.8 24.8 1 17.5Z",
  gondola: { x: 25, y: 32, width: 17.2, height: 11.3, rx: 3.6 },
};

/** The logo: a blimp, with fins and gondola in ink and the envelope in the accent colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox={BLIMP.viewBox} className={className} aria-hidden="true">
      <path d={BLIMP.fins} fill="var(--ink)" />
      <path d={BLIMP.body} fill="var(--accent)" />
      <rect className="mark-dot" {...BLIMP.gondola} fill="var(--ink)" />
    </svg>
  );
}

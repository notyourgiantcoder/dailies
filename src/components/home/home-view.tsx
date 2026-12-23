import type { ReactNode } from "react";
import type { BackdropId } from "@/lib/backdrops";
import { StudioDemo } from "./studio-demo";

const REASONS = [
  {
    title: "The link comes first",
    body: "It's ready before you start talking. The video uploads while you record, so there's hardly any wait when you stop.",
  },
  {
    title: "Edit after you've sent it",
    body: "Your screen and camera are separate files. Changes show up on the same link, with nothing to export.",
  },
  {
    title: "A crash doesn't cost you the take",
    body: "A copy stays on your computer until the upload finishes. If the tab closes, come back and pick it up.",
  },
];

/** What you see before recording. `dock` holds the real recording controls. */
export function HomeView({
  backdrop,
  onBackdropChange,
  dock,
}: {
  backdrop: BackdropId;
  onBackdropChange: (id: BackdropId) => void;
  dock: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 sm:px-7">
      <div className="flex flex-col items-center pt-[clamp(1.5rem,6vh,4.5rem)] text-center">
        <h1 className="display text-[clamp(2.5rem,6.4vw,5.25rem)]">
          Record now.
          <br />
          Fix it later.
        </h1>
        <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-soft">
          Share your screen in seconds. Then move your face, change the backdrop or zoom in, even
          after you&apos;ve sent the link.
        </p>
        <div className="mt-8 flex w-full flex-col items-center">{dock}</div>
      </div>
      <div className="mt-[clamp(3rem,9vh,6rem)]">
        <StudioDemo backdrop={backdrop} onBackdropChange={onBackdropChange} />
      </div>
      <ul className="grid gap-x-10 gap-y-8 pt-20 pb-24 md:grid-cols-3">
        {REASONS.map(({ title, body }) => (
          <li key={title} className="border-t border-line pt-5">
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-2 leading-relaxed text-soft">{body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** The homepage's scenery, tall enough to sit behind the demo. */
export function HomeBackground({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden bg-panel">
      <div className="dawn absolute inset-x-0 top-0 h-[min(78rem,86%)]" />
      {children}
    </div>
  );
}

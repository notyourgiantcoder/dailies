import { delay } from "./focus-text";

/** Compares when each kind of recorder has something to share. Not to scale. */
export function UploadTimeline() {
  return (
    <figure className="mat space-y-5 p-5 sm:space-y-8 sm:p-8">
      <Lane name="Dailies">
        <Bar startMs={0} className="top-0 left-0 w-[62%] bg-accent text-on-accent">
          Recording
        </Bar>
        <Bar startMs={150} className="top-11 left-[5%] w-[60%] bg-[#cfc2fb]">
          Uploading
        </Bar>
        <Marker at="0%" label="Link exists" startMs={0} />
        <Marker at="67%" label="Ready to watch" startMs={1550} isEnd />
      </Lane>
      <Lane name="Record first, upload after">
        <Bar startMs={0} className="top-0 left-0 w-[62%] bg-[#d9d6e2]">
          Recording
        </Bar>
        <Bar startMs={1400} className="top-11 left-[62%] w-[38%] bg-[#e9e7ef]">
          Uploading
        </Bar>
        <Marker at="100%" label="Ready to watch" startMs={2700} isEnd />
      </Lane>
      <figcaption className="sr-only">
        Dailies uploads during the recording, so the video is ready just after you stop. Uploading
        afterwards means waiting longer.
      </figcaption>
    </figure>
  );
}

function Lane({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-semibold sm:mb-3">{name}</p>
      <div className="relative h-28 sm:h-32">{children}</div>
    </div>
  );
}

function Bar({
  className,
  startMs,
  children,
}: {
  className: string;
  startMs: number;
  children: string;
}) {
  return (
    <span
      style={delay(startMs)}
      className={`grow absolute flex h-9 items-center rounded-lg px-3 text-sm font-medium ${className}`}
    >
      {children}
    </span>
  );
}

function Marker({
  at,
  label,
  startMs,
  isEnd = false,
}: {
  at: string;
  label: string;
  startMs: number;
  isEnd?: boolean;
}) {
  return (
    <span style={{ left: at, ...delay(startMs) }} className="pop absolute top-0 h-full">
      <span className="absolute top-0 -left-px h-20 w-0.5 sm:h-24 rounded-full bg-ink" />
      <span
        className={`absolute bottom-0 text-sm font-medium whitespace-nowrap ${isEnd ? "right-0" : "left-0"}`}
      >
        {label}
      </span>
    </span>
  );
}

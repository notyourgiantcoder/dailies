/** Compares when each kind of recorder has something to share. Not to scale. */
export function UploadTimeline() {
  return (
    <figure className="mat space-y-8 p-6 sm:p-8">
      <Lane name="Dailies">
        <Bar className="top-0 left-0 w-[62%] bg-accent text-on-accent">Recording</Bar>
        <Bar className="top-11 left-[5%] w-[60%] bg-[#cfc2fb]">Uploading</Bar>
        <Marker at="0%" label="Link exists" />
        <Marker at="67%" label="Ready to watch" isEnd />
      </Lane>
      <Lane name="Record first, upload after">
        <Bar className="top-0 left-0 w-[62%] bg-[#d9d6e2]">Recording</Bar>
        <Bar className="top-11 left-[62%] w-[38%] bg-[#e9e7ef]">Uploading</Bar>
        <Marker at="100%" label="Ready to watch" isEnd />
      </Lane>
      <figcaption className="sr-only">
        Dailies uploads during the recording, so the video is ready just after you stop. Other
        recorders start uploading at that point.
      </figcaption>
    </figure>
  );
}

function Lane({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 font-semibold">{name}</p>
      <div className="relative h-32">{children}</div>
    </div>
  );
}

function Bar({ className, children }: { className: string; children: string }) {
  return (
    <span
      className={`absolute flex h-9 items-center rounded-lg px-3 text-sm font-medium ${className}`}
    >
      {children}
    </span>
  );
}

function Marker({ at, label, isEnd = false }: { at: string; label: string; isEnd?: boolean }) {
  return (
    <span style={{ left: at }} className="absolute top-0 h-full">
      <span className="absolute top-0 -left-px h-24 w-0.5 rounded-full bg-ink" />
      <span
        className={`absolute bottom-0 text-sm font-medium whitespace-nowrap ${isEnd ? "right-0" : "left-0"}`}
      >
        {label}
      </span>
    </span>
  );
}

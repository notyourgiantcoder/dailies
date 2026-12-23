import { ButtonLink } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { LocalDate } from "@/components/ui/local-date";
import { Room } from "@/components/ui/room";
import { imagePath } from "@/lib/api";
import type { Recording } from "@/lib/recording";

/** What people see when a screenshot is shared with them: one flat picture. */
export function ScreenshotPage({ recording }: { recording: Recording }) {
  const { id, title, createdAt, sharedVersion } = recording;
  if (!sharedVersion) {
    return (
      <Room>
        <main className="grid flex-1 place-content-center gap-3 px-4 pb-32 text-center">
          <h1 className="display text-4xl">Not shared yet</h1>
          <p className="text-lg">Whoever took this screenshot is still working on it.</p>
        </main>
      </Room>
    );
  }
  const src = imagePath(id, "final", sharedVersion);
  return (
    <Room
      actions={
        <>
          <ButtonLink href={src} download={`${title}.png`} prefetch={false}>
            Download
          </ButtonLink>
          <CopyLinkButton recordingId={id} variant="solid" />
        </>
      }
    >
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-4 pb-12 sm:px-7">
        {/* eslint-disable-next-line @next/next/no-img-element -- it's already the right size, and private */}
        <img
          src={src}
          alt={title}
          className="rise-in max-h-[calc(100dvh-14rem)] max-w-full rounded-2xl shadow-[0_24px_60px_-24px_rgb(52_28_130/0.35)]"
        />
        <h1 className="display mt-6 text-2xl sm:text-3xl">{title}</h1>
        <LocalDate iso={createdAt} className="mt-1 text-sm" />
      </main>
    </Room>
  );
}

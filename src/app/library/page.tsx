import type { Metadata } from "next";
import { Video } from "lucide-react";
import { LibraryList } from "@/components/library/library-list";
import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";
import { listOwnRecordings } from "@/server/recordings";

export const metadata: Metadata = { title: "Library" };

export default async function Page() {
  return (
    <Room
      actions={
        <ButtonLink href="/record" variant="solid">
          <Video /> New recording
        </ButtonLink>
      }
    >
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-20 sm:px-7">
        <h1 className="display text-4xl sm:text-5xl">Library</h1>
        <LibraryList initial={await listOwnRecordings()} />
      </main>
    </Room>
  );
}

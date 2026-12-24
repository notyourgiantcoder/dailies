import type { Metadata } from "next";
import { HardDrive, Users, Video } from "lucide-react";
import { LibraryList } from "@/components/library/library-list";
import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";
import { signedInOrRedirect } from "@/server/owner";
import { listPlaylists } from "@/server/playlists";
import { listOwnRecordings } from "@/server/recordings";

export const metadata: Metadata = { title: "Library" };

export default async function Page() {
  await signedInOrRedirect("/library");
  return (
    <Room
      actions={
        <>
          <ButtonLink href="/teams" variant="outline" className="max-sm:hidden">
            <Users /> Teams
          </ButtonLink>
          <ButtonLink href="/settings/storage" variant="outline" className="max-md:hidden">
            <HardDrive /> Storage
          </ButtonLink>
          <ButtonLink href="/record" variant="solid">
            <Video /> Record
          </ButtonLink>
        </>
      }
    >
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-20 sm:px-7">
        <LibraryList
          initial={await listOwnRecordings()}
          initialPlaylists={await listPlaylists().catch(() => [])}
        />
      </main>
    </Room>
  );
}

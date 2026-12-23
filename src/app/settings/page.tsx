import type { Metadata } from "next";
import { StoragePanel } from "@/components/settings/storage-panel";
import { Room } from "@/components/ui/room";
import { getAccount, toPublicAccount } from "@/server/accounts";
import { signedInOrRedirect, siteOrigin } from "@/server/owner";

export const metadata: Metadata = { title: "Storage" };

export default async function Page() {
  const userId = await signedInOrRedirect("/settings");
  return (
    <Room>
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 sm:px-7">
        <h1 className="display text-4xl sm:text-5xl">Storage</h1>
        <p className="mt-3 max-w-[56ch] text-soft">
          Your videos are saved to storage you own. Blimp keeps only their titles, edits and
          comments. Anyone with a link can watch, without seeing where the file lives.
        </p>
        <StoragePanel
          initial={toPublicAccount(await getAccount(userId))}
          siteOrigin={await siteOrigin()}
        />
      </main>
    </Room>
  );
}

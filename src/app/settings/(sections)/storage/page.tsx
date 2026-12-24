import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { SettingsHeading } from "@/components/settings/settings-frame";
import { ButtonLink } from "@/components/ui/button";
import { StoragePanel } from "@/components/settings/storage-panel";
import { getAccount, toPublicAccount } from "@/server/accounts";
import { signedInOrRedirect, siteOrigin } from "@/server/owner";

export const metadata: Metadata = { title: "Storage" };

type Props = { searchParams: Promise<{ back?: string }> };

/** Only a video's own page, so the link can't be pointed anywhere else. */
const isVideoPath = (path: string | undefined): path is string =>
  Boolean(path && /^\/v\/[\w-]{12}(\?studio)?$/.test(path));

export default async function Page({ searchParams }: Props) {
  const userId = await signedInOrRedirect("/settings/storage");
  const { back } = await searchParams;
  return (
    <>
      {isVideoPath(back) && (
        <ButtonLink href={back} variant="outline" className="mb-6">
          <ArrowLeft /> Back to the video
        </ButtonLink>
      )}
      <SettingsHeading
        title="Storage"
        description="Your videos are saved to storage you own. Blimp keeps only their titles, edits and comments. Anyone with a link can watch, without seeing where the file lives."
      />
      <StoragePanel
        initial={toPublicAccount(await getAccount(userId))}
        siteOrigin={await siteOrigin()}
      />
    </>
  );
}

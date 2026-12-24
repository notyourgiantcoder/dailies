import type { Metadata } from "next";
import { BrowserRecorder } from "@/components/recorder/browser-recorder";
import { getAccount, toPublicAccount } from "@/server/accounts";
import { isAiOn } from "@/server/ai";
import { freeVideosOn } from "@/server/config";
import { signedInOrRedirect } from "@/server/owner";

export const metadata: Metadata = { title: "Record" };

/** Recording in the browser. The desktop app does more, and this page says what. */
export default async function Page() {
  const userId = await signedInOrRedirect("/record");
  const { storage } = toPublicAccount(await getAccount(userId));
  return (
    <BrowserRecorder
      storageLabel={storage?.label ?? null}
      hasAi={isAiOn}
      canRecordFree={freeVideosOn}
    />
  );
}

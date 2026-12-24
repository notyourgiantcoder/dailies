import type { Metadata } from "next";
import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { signedInOrRedirect } from "@/server/owner";

export const metadata: Metadata = { title: "Preferences" };

export default async function Page() {
  await signedInOrRedirect("/settings/preferences");
  return <PreferencesSettings />;
}

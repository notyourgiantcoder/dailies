import type { Metadata } from "next";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { signedInOrRedirect } from "@/server/owner";

export const metadata: Metadata = { title: "Profile" };

export default async function Page() {
  await signedInOrRedirect("/settings/profile");
  return <ProfileSettings />;
}

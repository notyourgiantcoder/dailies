import type { Metadata } from "next";
import { TeamsPage } from "@/components/teams/teams-page";
import { signedInOrRedirect } from "@/server/owner";
import { listMyTeams, myInvites } from "@/server/teams";

export const metadata: Metadata = { title: "Teams" };

export default async function Page() {
  await signedInOrRedirect("/teams");
  const [teams, invites] = await Promise.all([listMyTeams(), myInvites()]);
  return <TeamsPage initialTeams={teams} initialInvites={invites} />;
}

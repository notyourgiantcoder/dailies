import type { Metadata } from "next";
import { MembersSettings } from "@/components/settings/members-settings";
import { chooseTeam } from "@/lib/team";
import { signedInOrRedirect, siteOrigin } from "@/server/owner";
import { getTeam, listMyTeams, myInvites } from "@/server/teams";

export const metadata: Metadata = { title: "Members" };

type Props = { searchParams: Promise<{ team?: string }> };

export default async function Page({ searchParams }: Props) {
  const myId = await signedInOrRedirect("/settings/members");
  const { team: wanted } = await searchParams;
  const [teams, requests, origin] = await Promise.all([listMyTeams(), myInvites(), siteOrigin()]);
  const chosen = chooseTeam(teams, wanted);
  const team = chosen ? await getTeam(chosen.id) : null;
  return (
    <MembersSettings
      key={team?.id ?? "none"}
      teams={teams}
      initial={team}
      initialRequests={requests}
      myId={myId}
      siteOrigin={origin}
    />
  );
}

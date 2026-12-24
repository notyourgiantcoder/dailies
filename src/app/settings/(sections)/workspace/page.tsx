import type { Metadata } from "next";
import { WorkspaceSettings } from "@/components/settings/workspace-settings";
import { chooseTeam } from "@/lib/team";
import { signedInOrRedirect } from "@/server/owner";
import { getTeam, listMyTeams } from "@/server/teams";

export const metadata: Metadata = { title: "Workspace" };

type Props = { searchParams: Promise<{ team?: string }> };

export default async function Page({ searchParams }: Props) {
  const myId = await signedInOrRedirect("/settings/workspace");
  const { team: wanted } = await searchParams;
  const teams = await listMyTeams();
  const chosen = chooseTeam(teams, wanted);
  const team = chosen ? await getTeam(chosen.id) : null;
  return <WorkspaceSettings key={team?.id ?? "none"} teams={teams} team={team} myId={myId} />;
}

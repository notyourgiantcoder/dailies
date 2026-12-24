import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeamPage } from "@/components/teams/team-page";
import { HttpError } from "@/server/http";
import { getOwnerId, signedInOrRedirect, siteOrigin } from "@/server/owner";
import { getTeam } from "@/server/teams";

export const metadata: Metadata = { title: "Team" };

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const { id } = await params;
  await signedInOrRedirect(`/teams/${id}`);
  const team = await getTeam(id).catch((error: unknown) => {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  });
  if (!team) notFound();
  return <TeamPage initial={team} myId={(await getOwnerId())!} siteOrigin={await siteOrigin()} />;
}

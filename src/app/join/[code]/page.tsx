import type { Metadata } from "next";
import Link from "next/link";
import { JoinButton } from "@/components/teams/join-button";
import { AvatarStack } from "@/components/ui/avatars";
import { Room } from "@/components/ui/room";
import { signedInOrRedirect } from "@/server/owner";
import { teamForJoinCode } from "@/server/teams";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };

type Props = { params: Promise<{ code: string }> };

/** Where a join link lands: who the team is, and a button to join it. */
export default async function Page({ params }: Props) {
  const { code } = await params;
  await signedInOrRedirect(`/join/${code}`);
  const team = await teamForJoinCode(code);
  return (
    <Room>
      <main className="grid flex-1 place-items-center px-4 pb-20">
        <div className="mat w-full max-w-sm p-7 text-center">
          {team ? (
            <>
              <div className="flex justify-center">
                <AvatarStack people={team.people} size={44} />
              </div>
              <h1 className="display mt-5 text-3xl">Join {team.name}</h1>
              <p className="mt-2 text-soft">
                {team.memberCount === 1 ? "1 person is" : `${team.memberCount} people are`} already
                here, sharing videos and editing them together in Studio.
              </p>
              <JoinButton code={code} />
            </>
          ) : (
            <>
              <h1 className="display text-3xl">This link has expired</h1>
              <p className="mt-2 text-soft">
                Ask whoever sent it for a new one. Team owners can change the link at any time.
              </p>
              <Link
                href="/teams"
                className="mt-5 inline-block font-semibold text-accent-strong underline"
              >
                Your teams
              </Link>
            </>
          )}
        </div>
      </main>
    </Room>
  );
}

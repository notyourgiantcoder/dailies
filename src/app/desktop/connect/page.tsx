import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { ConnectApp } from "@/components/desktop/connect-app";
import { Room } from "@/components/ui/room";
import { signedInOrRedirect } from "@/server/owner";

export const metadata: Metadata = { title: "Sign in to the desktop app" };

/** Opened in the normal browser by the desktop app, to sign the app in. */
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code = "" } = await searchParams;
  await signedInOrRedirect(`/desktop/connect?code=${encodeURIComponent(code)}`);
  const user = await currentUser();
  return (
    <Room>
      <main className="grid flex-1 place-items-center px-4 pb-16">
        <ConnectApp
          code={code}
          email={user?.primaryEmailAddress?.emailAddress ?? ""}
          imageUrl={user?.imageUrl ?? ""}
        />
      </main>
    </Room>
  );
}

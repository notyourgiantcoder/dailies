import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";
import { sharePath } from "@/lib/api";

/** For anyone who opens a private link that isn't theirs. It says nothing about what's inside. */
export function PrivatePage({ id, isSignedIn }: { id: string; isSignedIn: boolean }) {
  return (
    <Room>
      <main className="m-auto max-w-lg px-6 pb-24 text-center">
        <span className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent-strong">
          <Lock className="size-6" />
        </span>
        <h1 className="display text-4xl sm:text-5xl">This one&apos;s private</h1>
        <p className="mt-4 mb-7 text-lg">
          {isSignedIn
            ? "Only its owner and the people they invited can open it. Ask them to invite you."
            : "Only its owner and the people they invited can open it. If that's you, sign in."}
        </p>
        <ButtonLink
          href={
            isSignedIn ? "/library" : `/sign-in?redirect_url=${encodeURIComponent(sharePath(id))}`
          }
          variant="solid"
        >
          {isSignedIn ? "Go to your library" : "Sign in"}
        </ButtonLink>
      </main>
    </Room>
  );
}

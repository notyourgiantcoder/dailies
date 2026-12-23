import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";

export default function NotFound() {
  return (
    <Room backdrop="paper">
      <main className="m-auto max-w-lg px-6 pb-24 text-center">
        <h1 className="display text-4xl sm:text-5xl">Nothing on this reel</h1>
        <p className="mt-4 mb-7 text-lg">
          The recording was deleted, or part of the link is missing. Ask for the link again.
        </p>
        <ButtonLink href="/" variant="solid">
          Make a recording
        </ButtonLink>
      </main>
    </Room>
  );
}

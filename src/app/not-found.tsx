import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";

export default function NotFound() {
  return (
    <Room>
      <main className="m-auto max-w-lg px-6 pb-24 text-center">
        <h1 className="display text-4xl sm:text-5xl">This one floated off</h1>
        <p className="mt-4 mb-7 text-lg">
          The recording was deleted, or part of the link is missing. Ask for the link again.
        </p>
        <ButtonLink href="/record" variant="solid">
          Make a recording
        </ButtonLink>
      </main>
    </Room>
  );
}

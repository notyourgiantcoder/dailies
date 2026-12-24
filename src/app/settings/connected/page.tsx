import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Room } from "@/components/ui/room";

export const metadata: Metadata = { title: "Storage" };

/** Where Google sends people back. Often a browser tab the desktop app opened. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <Room>
      <main className="grid flex-1 place-items-center px-4 pb-16">
        <div className="mat flex max-w-md flex-col items-center px-8 py-12 text-center">
          {error ? (
            <CircleAlert className="size-10 text-live" />
          ) : (
            <CircleCheck className="size-10 text-[#1f9d55]" />
          )}
          <h1 className="mt-4 text-2xl font-semibold">
            {error ? "Google Drive isn't connected" : "Google Drive is connected"}
          </h1>
          <p className="mt-2 text-soft">
            {error === "cancelled"
              ? "You didn't give Blimp access. Nothing changed."
              : error
                ? error
                : "New videos go to the Blimp folder in your Drive. If you started in the desktop app, you can close this tab and go back to it."}
          </p>
          <ButtonLink href="/settings/storage" variant="outline" className="mt-6">
            Back to storage
          </ButtonLink>
        </div>
      </main>
    </Room>
  );
}

"use client";

import { Users } from "lucide-react";
import { AvatarStack } from "@/components/ui/avatars";
import type { Person, Presence } from "@/lib/team";

/** Who else has this video open in Studio, and a word when one of them changes it. */
export function LiveAvatars({
  teamName,
  people,
  changedBy,
}: {
  teamName: string;
  people: Presence[];
  changedBy: Person | null;
}) {
  const names = people.map((person) => person.name).join(", ");
  return (
    <div className="relative flex items-center gap-2 pr-1">
      <span
        title={people.length ? `Editing now: ${names}` : `Shared with ${teamName}`}
        className="flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-xs font-semibold text-soft"
      >
        {people.length > 0 ? (
          <>
            <AvatarStack people={people} rings size={28} />
            <span className="flex items-center gap-1.5 max-md:hidden">
              <span className="size-1.5 animate-pulse rounded-full bg-[#2f9e44]" />
              Live
            </span>
          </>
        ) : (
          <>
            <Users className="ml-1.5 size-4" />
            <span className="max-w-28 truncate max-md:hidden">{teamName}</span>
          </>
        )}
      </span>
      {changedBy && (
        <span
          role="status"
          className="focus-in absolute top-full right-0 z-40 mt-2 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {changedBy.name} changed it
        </span>
      )}
    </div>
  );
}

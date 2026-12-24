"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { HardDrive, Library, LogIn, LogOut, Settings, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDesktop } from "@/lib/desktop";
import { Avatar } from "./avatars";
import { ButtonLink } from "./button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "./menu";

/** "Sign in", or the person's picture with their menu: library, teams, settings and sign out. */
export function AccountButton() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const desktop = useDesktop();
  if (!isLoaded) return <span className="size-9" />;
  if (!isSignedIn) {
    return (
      <ButtonLink href="/sign-in" variant="outline">
        <LogIn /> Sign in
      </ButtonLink>
    );
  }

  const email = user.primaryEmailAddress?.emailAddress;
  const person = {
    userId: user.id,
    name: user.fullName || email || "You",
    imageUrl: user.hasImage ? user.imageUrl : null,
  };
  return (
    <Menu>
      <MenuTrigger
        aria-label="Your account"
        className="shrink-0 rounded-full transition-[filter] hover:brightness-95 data-[state=open]:ring-2 data-[state=open]:ring-accent/40"
      >
        <Avatar person={person} size={36} />
      </MenuTrigger>
      <MenuContent align="end" className="w-64">
        <div className="flex items-center gap-3 px-3 pt-2 pb-2.5">
          <Avatar person={person} size={36} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{person.name}</span>
            {email && <span className="block truncate text-xs text-soft">{email}</span>}
          </span>
        </div>
        <MenuSeparator />
        <MenuItem icon={<Library />} onSelect={() => router.push("/library")}>
          Library
        </MenuItem>
        <MenuItem icon={<Users />} onSelect={() => router.push("/settings/members")}>
          Teams
        </MenuItem>
        <MenuItem icon={<HardDrive />} onSelect={() => router.push("/settings/storage")}>
          Storage
        </MenuItem>
        <MenuItem icon={<Settings />} onSelect={() => router.push("/settings/profile")}>
          Settings
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          icon={<LogOut />}
          onSelect={() => void signOut({ redirectUrl: desktop ? "/sign-in" : "/" })}
        >
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { HardDrive, Library, LogIn, Users } from "lucide-react";
import { ButtonLink } from "./button";

/** "Sign in", or the person's picture with their menu: library, storage and sign out. */
export function AccountButton() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <span className="size-9" />;
  if (!isSignedIn) {
    return (
      <ButtonLink href="/sign-in" variant="outline">
        <LogIn /> Sign in
      </ButtonLink>
    );
  }
  return (
    <UserButton appearance={{ elements: { avatarBox: "size-9" } }}>
      <UserButton.MenuItems>
        <UserButton.Link
          label="Library"
          labelIcon={<Library className="size-4" />}
          href="/library"
        />
        <UserButton.Link label="Teams" labelIcon={<Users className="size-4" />} href="/teams" />
        <UserButton.Link
          label="Storage"
          labelIcon={<HardDrive className="size-4" />}
          href="/settings"
        />
      </UserButton.MenuItems>
    </UserButton>
  );
}

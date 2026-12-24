"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import {
  ChevronDown,
  Download,
  FilePlus2,
  Keyboard,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  MessageCircleWarning,
  Settings,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { useRecordingMode } from "@/components/recorder/use-recording-mode";
import { api } from "@/lib/api";
import { useDesktop } from "@/lib/desktop";
import type { TeamSummary } from "@/lib/team";
import { Mark } from "./mark";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
} from "./menu";
import { ShortcutsDialog } from "./shortcuts-dialog";

const REPO = "https://github.com/notyourgiantcoder/dailies";

/**
 * The logo, which opens everything else: your videos, recording, settings, teams, help and
 * signing out. Signed out, it's just the way home.
 */
export function WorkspaceMenu({ size = "size-9" }: { size?: string }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const desktop = useDesktop();
  const [, setMode] = useRecordingMode();
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  if (!isLoaded || !isSignedIn) {
    return (
      <Link href="/" aria-label="Blimp home" className="shrink-0 rounded-xl">
        <Mark className={size} />
      </Link>
    );
  }

  const email = user.primaryEmailAddress?.emailAddress;
  const firstName = user.firstName || user.username || email?.split("@")[0] || "Your";
  // The app opens its own recorder; older copies of it can't be asked to, so they don't offer.
  const canRecord = !desktop || Boolean(desktop.record);
  const record = (mode: "instant" | "studio") => {
    setMode(mode);
    if (desktop?.record) desktop.record();
    else router.push("/record");
  };

  return (
    <>
      <Menu
        onOpenChange={(open) => {
          if (open && !teams) api.listTeams().then(setTeams, () => setTeams([]));
        }}
      >
        <MenuTrigger
          aria-label="Blimp menu"
          className="group flex shrink-0 items-center gap-1 rounded-xl p-0.5 pr-1.5 transition-colors hover:bg-hover data-[state=open]:bg-hover"
        >
          <Mark className={size} />
          <ChevronDown className="size-4 text-soft transition-transform group-data-[state=open]:rotate-180" />
        </MenuTrigger>
        <MenuContent className="w-72">
          {email && <MenuLabel>{email}</MenuLabel>}
          <DropdownMenu.Group>
            <MenuItem
              icon={<Mark className="!size-6 rounded-md" />}
              onSelect={() => router.push("/library")}
            >
              <span className="flex items-center justify-between gap-2">
                {firstName}&apos;s workspace
                <span className="text-accent">✓</span>
              </span>
            </MenuItem>
            {teams?.map((team) => (
              <MenuItem
                key={team.id}
                icon={
                  <span className="grid size-6 place-items-center rounded-md bg-accent/12 text-xs font-bold text-accent-strong uppercase">
                    {team.name.trim().charAt(0) || "T"}
                  </span>
                }
                onSelect={() => router.push(`/teams/${team.id}`)}
              >
                {team.name}
              </MenuItem>
            ))}
          </DropdownMenu.Group>
          <MenuSeparator />
          <MenuItem icon={<LayoutGrid />} onSelect={() => router.push("/library")}>
            My videos
          </MenuItem>
          {canRecord && (
            <>
              <MenuItem icon={<Video />} onSelect={() => record("instant")}>
                Record a video
              </MenuItem>
              <MenuItem icon={<FilePlus2 />} onSelect={() => record("studio")}>
                New video
              </MenuItem>
            </>
          )}
          <MenuSeparator />
          <MenuItem icon={<Settings />} onSelect={() => router.push("/settings/profile")}>
            Settings
          </MenuItem>
          <MenuItem icon={<Users />} onSelect={() => router.push("/settings/members")}>
            Add &amp; manage members
          </MenuItem>
          <MenuSeparator />
          <MenuSub icon={<LifeBuoy />} label="Help & support">
            <MenuItem icon={<Keyboard />} onSelect={() => setIsShortcutsOpen(true)}>
              Keyboard shortcuts
            </MenuItem>
            {!desktop && (
              <MenuItem icon={<Download />} onSelect={() => router.push("/#desktop")}>
                Get the desktop app
              </MenuItem>
            )}
            <MenuItem
              icon={<Sparkles />}
              onSelect={() => window.open(`${REPO}/releases`, "_blank", "noopener")}
            >
              What&apos;s new
            </MenuItem>
            <MenuItem
              icon={<MessageCircleWarning />}
              onSelect={() => window.open(`${REPO}/issues/new`, "_blank", "noopener")}
            >
              Report a problem
            </MenuItem>
          </MenuSub>
          <MenuSeparator />
          <MenuItem
            icon={<LogOut />}
            onSelect={() => void signOut({ redirectUrl: desktop ? "/sign-in" : "/" })}
          >
            Sign out
          </MenuItem>
        </MenuContent>
      </Menu>
      <ShortcutsDialog open={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
    </>
  );
}

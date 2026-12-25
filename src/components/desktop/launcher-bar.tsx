"use client";

import {
  Bell,
  CircleHelp,
  CloudUpload,
  Download,
  Ellipsis,
  Globe,
  Info,
  ListChecks,
  Lock,
  Palette,
  Power,
  Settings,
  StickyNote,
  Upload,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  PANEL,
} from "@/components/ui/menu";
import type { CameraEffects } from "@/lib/edit";
import { hasEffects } from "@/render/camera-effects";
import type { LauncherPanel } from "./launcher-panels";
import type { TakeAccess } from "./take-choices";

/** Under the devices: how you look, what you'll say, who can watch, and everything else. */
export function LauncherBar({
  canUseEffects,
  effects,
  areNotesOpen,
  onNotes,
  access,
  onAccess,
  hasNews,
  onPanel,
  onSettings,
  onHelp,
  onQuit,
}: {
  /** False while the camera is off. */
  canUseEffects: boolean;
  effects: CameraEffects;
  areNotesOpen: boolean;
  onNotes: () => void;
  access: TakeAccess;
  onAccess: (access: TakeAccess) => void;
  /** Something happened that hasn't been seen, marked with a dot. */
  hasNews: boolean;
  onPanel: (panel: LauncherPanel) => void;
  onSettings: () => void;
  onHelp: () => void;
  onQuit: () => void;
}) {
  const isPrivate = access === "private";
  return (
    <div role="toolbar" aria-label="Before you record" className="launcher-bar my-auto">
      <BarButton
        icon={<Palette />}
        label="Effects"
        isOn={canUseEffects && hasEffects(effects)}
        disabled={!canUseEffects}
        title={
          canUseEffects ? "Blur your room, add a filter or light" : "Turn the camera on for effects"
        }
        onClick={() => onPanel("effects")}
      />
      <BarButton
        icon={<StickyNote />}
        label="Notes"
        isOn={areNotesOpen}
        aria-pressed={areNotesOpen}
        title="A teleprompter only you see. It's left out of the video."
        onClick={onNotes}
      />
      <Menu>
        <MenuTrigger asChild>
          <BarButton
            icon={isPrivate ? <Lock /> : <Globe />}
            label={isPrivate ? "Private" : "Public"}
            isOn={isPrivate}
            title="Who can open the link"
          />
        </MenuTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            align="center"
            sideOffset={8}
            collisionPadding={16}
            className={`${PANEL} w-64`}
          >
            <DropdownMenu.RadioGroup
              value={access}
              onValueChange={(next) => onAccess(next as TakeAccess)}
            >
              <AccessChoice value="public" icon={<Globe />} name="Public">
                Anyone with the link can watch
              </AccessChoice>
              <AccessChoice value="private" icon={<Lock />} name="Private">
                Only you and people you invite
              </AccessChoice>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </Menu>
      <Menu>
        <MenuTrigger asChild>
          <BarButton icon={<Ellipsis />} label="More" hasDot={hasNews} />
        </MenuTrigger>
        <MenuContent
          side="top"
          align="end"
          collisionPadding={16}
          className="max-h-(--radix-dropdown-menu-content-available-height) !min-w-52 !overflow-y-auto [&_[role=menuitem]]:h-[2.125rem] [&_[role=menuitem]]:text-sm"
        >
          <MenuItem icon={<Settings />} onSelect={onSettings}>
            Settings
          </MenuItem>
          <MenuItem icon={<Upload />} onSelect={() => onPanel("uploads")}>
            Uploads
          </MenuItem>
          <MenuItem icon={<Bell />} onSelect={() => onPanel("notifications")}>
            <span className="flex items-center gap-2">
              Notifications
              {hasNews && <span className="size-2 rounded-full bg-live" />}
            </span>
          </MenuItem>
          <MenuItem icon={<Download />} onSelect={() => onPanel("updates")}>
            Updates
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={<ListChecks />} onSelect={() => onPanel("start")}>
            Quick start
          </MenuItem>
          <MenuItem icon={<Info />} onSelect={() => onPanel("about")}>
            About
          </MenuItem>
          <MenuItem icon={<CircleHelp />} onSelect={onHelp}>
            Help
          </MenuItem>
          <MenuItem icon={<CloudUpload />} onSelect={() => onPanel("logs")}>
            Submit logs
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Power />} onSelect={onQuit}>
            Quit
          </MenuItem>
        </MenuContent>
      </Menu>
    </div>
  );
}

function BarButton({
  icon,
  label,
  isOn = false,
  hasDot = false,
  ...rest
}: ComponentProps<"button"> & {
  icon: ReactNode;
  label: string;
  isOn?: boolean;
  hasDot?: boolean;
}) {
  return (
    <button type="button" data-on={isOn || undefined} {...rest}>
      <span className="relative">
        {icon}
        {hasDot && (
          <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-live ring-2 ring-white" />
        )}
      </span>
      {label}
      {hasDot && <span className="sr-only">, something new</span>}
    </button>
  );
}

function AccessChoice({
  value,
  icon,
  name,
  children,
}: {
  value: TakeAccess;
  icon: ReactNode;
  name: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu.RadioItem
      value={value}
      className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2 outline-none select-none data-[highlighted]:bg-hover data-[state=checked]:text-accent-strong [&>svg]:size-[1.125rem] [&>svg]:shrink-0"
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{name}</span>
        <span className="block text-xs text-soft">{children}</span>
      </span>
      <DropdownMenu.ItemIndicator>
        <span className="block size-2 rounded-full bg-accent" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  );
}

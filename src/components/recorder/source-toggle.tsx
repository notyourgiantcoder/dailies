"use client";

import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";

/** Turns a source on or off, with a menu when there is more than one device. */
export function SourceToggle({
  label,
  iconOn,
  iconOff,
  isOn,
  onToggle,
  disabled,
  devices = [],
  deviceId,
  onDeviceChange,
}: {
  label: string;
  iconOn: ReactNode;
  iconOff: ReactNode;
  isOn: boolean;
  onToggle: () => void;
  disabled?: boolean;
  devices?: MediaDeviceInfo[];
  deviceId?: string;
  onDeviceChange?: (id: string) => void;
}) {
  const hasMenu = devices.length > 1;
  return (
    <div className="flex items-center rounded-[0.7rem] transition-colors has-[[aria-pressed=true]]:bg-hover">
      <button
        type="button"
        aria-pressed={isOn}
        disabled={disabled}
        onClick={onToggle}
        className={`flex h-11 items-center gap-2 rounded-[0.7rem] pl-3.5 text-[0.9375rem] font-medium transition-colors hover:bg-hover disabled:pointer-events-none disabled:opacity-45 aria-[pressed=false]:text-soft aria-[pressed=false]:line-through [&_svg]:size-5 ${hasMenu ? "pr-2" : "pr-4"}`}
      >
        {isOn ? iconOn : iconOff}
        {label}
      </button>
      {hasMenu && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            aria-label={`Choose ${label.toLowerCase()}`}
            className="mr-1 grid size-8 place-items-center rounded-[0.7rem] hover:bg-hover [&_svg]:size-4"
          >
            <ChevronDown />
          </DropdownMenu.Trigger>
          <DropdownMenu.Content
            side="top"
            sideOffset={10}
            className="z-30 max-w-xs rounded-xl bg-panel p-1.5 text-ink shadow-xl ring-1 ring-line"
          >
            <DropdownMenu.RadioGroup
              value={deviceId ?? devices[0].deviceId}
              onValueChange={onDeviceChange}
            >
              {devices.map((device) => (
                <DropdownMenu.RadioItem
                  key={device.deviceId}
                  value={device.deviceId}
                  className="flex cursor-pointer items-center gap-2 rounded-lg py-2 pr-4 pl-8 text-sm outline-none data-highlighted:bg-hover"
                >
                  <DropdownMenu.ItemIndicator className="absolute left-3.5 [&_svg]:size-4">
                    <Check />
                  </DropdownMenu.ItemIndicator>
                  <span className="truncate">{device.label}</span>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      )}
    </div>
  );
}

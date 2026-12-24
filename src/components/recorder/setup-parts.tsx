"use client";

import type { ReactNode } from "react";
import { Select } from "@/components/ui/select";

// Parts shared by the desktop launcher and the web recorder's setup panel. Both wrap them in
// `.kit`, which styles them for a dark or a light background.

/** A camera, microphone or sound source: which one, and an On/Off switch. */
export function DeviceRow({
  label,
  icon,
  isOn,
  disabled = false,
  onToggle,
  devices = [],
  deviceId,
  onDevice,
}: {
  label: string;
  icon: ReactNode;
  isOn: boolean;
  disabled?: boolean;
  onToggle: () => void;
  devices?: MediaDeviceInfo[];
  deviceId?: string;
  onDevice?: (id: string) => void;
}) {
  const named = devices.filter((device) => device.deviceId);
  return (
    <div className={disabled ? "opacity-40" : ""}>
      <div className="flex h-12 items-center gap-2.5 pr-2 pl-1.5">
        <span className={`row-icon ${isOn ? "" : "text-soft"}`}>{icon}</span>
        {/* Before permission is given, devices have no ids yet, so there's nothing to pick. */}
        {named.length > 0 && onDevice && isOn ? (
          <Select
            label={`Which ${label.toLowerCase()}`}
            value={
              named.some((device) => device.deviceId === deviceId) ? deviceId! : named[0].deviceId
            }
            onChange={onDevice}
            disabled={disabled}
            choices={named.map((device) => ({
              value: device.deviceId,
              label: device.label || label,
            }))}
            className="device-select !h-8 !border-0 !px-1 [&:not(:hover)]:!bg-transparent"
          />
        ) : (
          <span className={`flex-1 truncate text-sm font-medium ${isOn ? "" : "text-soft"}`}>
            {isOn ? label : `No ${label.toLowerCase()}`}
          </span>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-label={label}
          disabled={disabled}
          onClick={onToggle}
          className="toggle-pill"
        >
          {isOn ? "On" : "Off"}
        </button>
      </div>
    </div>
  );
}

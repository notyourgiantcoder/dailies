"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Select } from "@/components/ui/select";

// Parts shared by the desktop launcher and the web recorder's setup panel. Both wrap them in
// `.kit`, which styles them for a dark or a light background.

/** A thin bar that moves with your voice, so a dead mic shows up before you record. */
export function MicLevel({ deviceId, active }: { deviceId?: string; active: boolean }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const meter = bar.current;
    if (!active || !meter) return;
    let cancelled = false;
    let stop = () => {};
    navigator.mediaDevices
      .getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((track) => track.stop());
        const context = new AudioContext();
        // Without a click first, Chromium may start it paused.
        void context.resume().catch(() => undefined);
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        let frame = 0;
        let shown = 0;
        const draw = () => {
          analyser.getByteTimeDomainData(samples);
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128) / 128);
          shown = Math.max(peak * 1.6, shown * 0.88);
          // The `scale` that the class starts at zero. A transform would be multiplied by it.
          meter.style.scale = `${Math.min(1, shown)} 1`;
          frame = requestAnimationFrame(draw);
        };
        draw();
        stop = () => {
          cancelAnimationFrame(frame);
          stream.getTracks().forEach((track) => track.stop());
          void context.close().catch(() => undefined);
        };
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop();
      meter.style.scale = "0 1";
    };
  }, [deviceId, active]);
  return (
    <span aria-hidden className="mr-2 mb-2.5 ml-13 block h-1 overflow-hidden rounded-full bg-hover">
      <span
        ref={bar}
        className="block h-full origin-left scale-x-0 rounded-full bg-[#30d158] transition-transform duration-75"
      />
    </span>
  );
}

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
  children,
}: {
  label: string;
  icon: ReactNode;
  isOn: boolean;
  disabled?: boolean;
  onToggle: () => void;
  devices?: MediaDeviceInfo[];
  deviceId?: string;
  onDevice?: (id: string) => void;
  children?: ReactNode;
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
      {isOn && children}
    </div>
  );
}

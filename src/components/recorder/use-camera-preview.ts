"use client";

import { useEffect, useState } from "react";
import { cameraConstraints } from "@/recorder/capture";

/** Permission is only checked, never requested: nobody should be prompted on arrival. */
async function isAllowed(name: "camera" | "microphone") {
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/** Shows the camera before recording, for anyone who has allowed it before. */
export function useCameraPreview(enabled: boolean, cameraId: string | undefined) {
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current: MediaStream | null = null;
    let cancelled = false;
    void (async () => {
      if (!(await isAllowed("camera"))) return;
      const opened = await navigator.mediaDevices
        .getUserMedia({ video: cameraConstraints(cameraId) })
        .catch(() => null);
      if (cancelled) opened?.getTracks().forEach((track) => track.stop());
      else {
        current = opened;
        setStream(opened);
      }
    })();
    return () => {
      cancelled = true;
      current?.getTracks().forEach((track) => track.stop());
      setStream(null);
    };
  }, [enabled, cameraId]);

  return stream;
}

/** Cameras and microphones by name. Browsers hide the names until access is allowed. */
export function useDevices(refreshKey: unknown) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const load = async () => {
      const all = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? [];
      setDevices(all.filter((device) => device.label !== ""));
    };
    void load();
    navigator.mediaDevices?.addEventListener("devicechange", load);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", load);
  }, [refreshKey]);
  return {
    cameras: devices.filter((device) => device.kind === "videoinput"),
    microphones: devices.filter((device) => device.kind === "audioinput"),
  };
}

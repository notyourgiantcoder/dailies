import { type ReactNode, Suspense } from "react";
import { SettingsFrame } from "@/components/settings/settings-frame";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <SettingsFrame>{children}</SettingsFrame>
    </Suspense>
  );
}

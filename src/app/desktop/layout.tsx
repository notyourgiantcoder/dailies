import type { Metadata } from "next";

export const metadata: Metadata = { title: "Blimp", robots: { index: false } };

/** The desktop app's windows are see-through, so nothing here paints a page background. */
export default function DesktopLayout({ children }: { children: React.ReactNode }) {
  return children;
}

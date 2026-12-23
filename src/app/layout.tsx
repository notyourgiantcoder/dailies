import type { Metadata } from "next";
import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Dailies", template: "%s | Dailies" },
  description: "Record your screen, share the link, and restyle the video afterwards.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}

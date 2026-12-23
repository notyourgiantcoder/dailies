import type { Metadata } from "next";
import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  // Chat apps need full addresses for the pictures beside a link.
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Blimp", template: "%s | Blimp" },
  description: "Record your screen, share the link, and restyle the video afterwards.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}

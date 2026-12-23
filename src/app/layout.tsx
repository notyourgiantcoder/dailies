import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  // Chat apps need full addresses for the pictures beside a link.
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Blimp", template: "%s | Blimp" },
  description:
    "Record your screen from the desktop app, keep it in your own storage, and share the link.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          appearance={{
            variables: {
              colorPrimary: "#6b43e0",
              colorForeground: "#110d1c",
              fontFamily: '"Instrument Sans Variable", system-ui, sans-serif',
              borderRadius: "0.75rem",
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}

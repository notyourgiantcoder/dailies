import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Tooltips } from "@/components/ui/tooltips";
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
          localization={{
            signIn: {
              start: {
                title: "Sign in to Blimp",
                subtitle: "Welcome back. Sign in to record and share.",
              },
            },
            signUp: {
              start: {
                title: "Create your Blimp account",
                subtitle: "Free. Your videos stay in your own storage.",
              },
            },
          }}
          appearance={{
            variables: {
              colorPrimary: "#4f9a0a",
              colorPrimaryForeground: "#15161a",
              colorForeground: "#15161a",
              colorBackground: "#ffffff",
              fontFamily: '"Instrument Sans Variable", system-ui, sans-serif',
              borderRadius: "0.8rem",
            },
            elements: {
              // The same rim and soft shadow as Blimp's own panels.
              cardBox: {
                borderRadius: "1.5rem",
                boxShadow:
                  "0 0 0 1px rgb(79 154 10 / 0.1), 0 0 0 6px rgb(255 255 255 / 0.6), 0 28px 60px -26px rgb(20 22 28 / 0.34)",
              },
              formButtonPrimary: {
                background: "linear-gradient(180deg, #d8f784, #a9e43f 55%, #8ccf2a)",
                color: "#15161a",
                boxShadow:
                  "inset 0 1px 0 0 rgb(255 255 255 / 0.32), 0 10px 22px -10px rgb(110 180 20 / 0.7)",
              },
            },
          }}
        >
          {children}
          <Tooltips />
        </ClerkProvider>
      </body>
    </html>
  );
}

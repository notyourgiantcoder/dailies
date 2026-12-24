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
              colorPrimary: "#6b43e0",
              colorForeground: "#110d1c",
              colorBackground: "#ffffff",
              fontFamily: '"Instrument Sans Variable", system-ui, sans-serif',
              borderRadius: "0.8rem",
            },
            elements: {
              // The same rim and violet shadow as Blimp's own panels.
              cardBox: {
                borderRadius: "1.5rem",
                boxShadow:
                  "0 0 0 1px rgb(107 67 224 / 0.1), 0 0 0 6px rgb(255 255 255 / 0.6), 0 28px 60px -26px rgb(59 31 168 / 0.34)",
              },
              formButtonPrimary: {
                background: "linear-gradient(180deg, #9a7af7, #6b43e0 55%, #5630c4)",
                boxShadow:
                  "inset 0 1px 0 0 rgb(255 255 255 / 0.32), 0 10px 22px -10px rgb(91 52 224 / 0.75)",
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

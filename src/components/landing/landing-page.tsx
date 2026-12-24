import "@fontsource-variable/source-serif-4/wght.css";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "@fontsource-variable/caveat/wght.css";
import { ChevronDown, Download, LogIn } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { DesktopSection } from "./desktop-section";
import { FeatureSections } from "./features";
import { FirstTake } from "./first-take";
import { delay } from "./focus-text";
import { Hero } from "./hero";
import { SiteFooter } from "./site-footer";
import { SiteNav } from "./site-nav";
import { Sky } from "./sky";
import { ProductVideo } from "./product-video";
import { SayItOnce } from "./say-it-once";
import "./landing.css";

const QUESTIONS = [
  {
    question: "Do the people I send it to need anything?",
    answer: "No. The link opens in their browser. They can watch and comment without signing up.",
  },
  {
    question: "Does editing change the original?",
    answer:
      "Never. Edits are saved as settings beside the video, so you can undo a cut or move the camera back whenever you like.",
  },
  {
    question: "Where are my videos kept?",
    answer:
      "In storage you own: your Google Drive, or an S3-compatible bucket such as Amazon S3, Cloudflare R2 or Backblaze B2. Blimp keeps only the titles, edits and comments, and your files stay private.",
  },
  {
    question: "What do I need to record?",
    answer:
      "The desktop app for Windows, macOS or Linux, and an account. Your coding agent can install it for you. Recording happens in the app, not in a browser tab.",
  },
  {
    question: "Who can see my video?",
    answer:
      "Anyone with the link. It isn't listed anywhere, and search engines are asked to skip it. Delete the video and the link stops working.",
  },
  {
    question: "What can't it do yet?",
    answer:
      "Recordings stop at 10 minutes, and you place zooms yourself: Blimp doesn't follow your clicks yet. The desktop app isn't signed, so your computer asks you to confirm it the first time.",
  },
];

function StartButton() {
  return (
    <ButtonLink href="#desktop" variant="solid" className="h-12 px-6 text-base">
      <Download /> Download Blimp
    </ButtonLink>
  );
}

export function LandingPage() {
  return (
    <div className="landing-page relative isolate flex min-h-dvh flex-col text-ink">
      <SiteNav />
      <main className="px-2.5 pt-(--nav-height) pb-2.5 sm:px-5 lg:px-8">
        <div className="landing-card">
          <div className="relative">
            <Sky />
            <Hero />
            <div
              style={delay(1050)}
              className="rise-up relative z-10 mx-auto mt-[clamp(3rem,8vh,4.5rem)] w-full max-w-6xl px-4 sm:px-7"
            >
              <ProductVideo />
            </div>
          </div>

          <SayItOnce />

          <FeatureSections />

          <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
            <DesktopSection />

            <section className="mx-auto max-w-3xl pt-28 sm:pt-40">
              <h2 id="questions" className="display scroll-mt-24 text-3xl sm:text-4xl">
                Before you press record
              </h2>
              <div className="mt-8 border-t border-line">
                {QUESTIONS.map(({ question, answer }) => (
                  <details key={question} className="group border-b border-line">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-lg py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                      {question}
                      <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="max-w-[60ch] pb-6 leading-relaxed text-soft">{answer}</p>
                  </details>
                ))}
              </div>
            </section>

            <FirstTake>
              <StartButton />
              <ButtonLink href="/sign-in" variant="outline" className="h-12 px-6 text-base">
                <LogIn /> Sign in
              </ButtonLink>
            </FirstTake>
          </div>
          <div className="h-20 sm:h-28" />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

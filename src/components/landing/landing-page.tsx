import { ArrowRight, ChevronDown, Download, LogIn, Play } from "lucide-react";
import { RescueNotice } from "@/components/recorder/rescue-notice";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { Mark } from "@/components/ui/mark";
import { Room } from "@/components/ui/room";
import { backdropStyle } from "@/lib/backdrops";
import { FeatureReel } from "./feature-reel";
import { delay, FocusText } from "./focus-text";
import { Kit } from "./kit";
import { LensBackground } from "./lens-background";
import { NavNotch } from "./nav-notch";
import { REPO_URL } from "@/lib/project";
import { DesktopSection, GitHubMark } from "./desktop-section";
import { SECTIONS } from "./sections";
import { StudioDemo } from "./studio-demo";
import { TakeStory } from "./take-story";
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
    <Room
      hasIntro
      background={<LensBackground />}
      actions={
        <>
          {SECTIONS.map(({ href, label }) => (
            <ButtonLink key={href} href={href} className="max-md:hidden">
              {label}
            </ButtonLink>
          ))}
          <a
            href={REPO_URL}
            aria-label="Blimp on GitHub"
            title="Blimp on GitHub"
            className="grid size-10 place-items-center rounded-xl transition-colors hover:bg-hover"
          >
            <GitHubMark className="size-5" />
          </a>
        </>
      }
    >
      <NavNotch />
      <main>
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
          <section className="flex flex-col items-center pt-[clamp(1.5rem,7vh,5rem)] text-center">
            <RescueNotice />
            <a
              href="#desktop"
              style={delay(450)}
              className="focus-in group mb-7 inline-flex items-center gap-2 rounded-full bg-panel py-1 pr-3 pl-1 text-sm font-medium shadow-sm ring-1 ring-line transition-colors hover:ring-accent/40"
            >
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                New
              </span>
              Your videos live in your own Drive or bucket
              <ArrowRight className="size-4 text-soft transition-transform group-hover:translate-x-0.5" />
            </a>
            <h1 className="display text-[clamp(2.5rem,6.8vw,5.5rem)]">
              <FocusText startMs={650}>Record now.</FocusText>
              <br />
              <FocusText startMs={900}>Fix it later.</FocusText>
            </h1>
            <p
              style={delay(1150)}
              className="focus-in mt-6 max-w-[42ch] text-lg leading-relaxed text-soft"
            >
              Share your screen in seconds. Then move your face, change the backdrop or zoom in,
              even after you&apos;ve sent the link.
            </p>
            <div
              style={delay(1300)}
              className="focus-in mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <StartButton />
              <ButtonLink href="#how" variant="outline" className="h-12 px-6 text-base">
                <Play /> See how it works
              </ButtonLink>
            </div>
            <p style={delay(1400)} className="focus-in mt-4 text-sm text-soft">
              Free. Sign in, connect your Google Drive or a bucket, and record.
            </p>
          </section>

          <div style={delay(1050)} className="rise-up mt-[clamp(3rem,8vh,5rem)]">
            <StudioDemo />
          </div>
        </div>

        <section className="mx-auto w-full max-w-6xl px-4 pt-28 sm:px-7 sm:pt-40">
          <h2 id="how" className="display scroll-mt-24 text-[clamp(2.1rem,5vw,4rem)]">
            One take, start to finish
          </h2>
          <div className="mt-8 sm:mt-12">
            <TakeStory />
          </div>
        </section>

        <div id="features" className="mt-28 sm:mt-40">
          <FeatureReel />
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
          <section className="pt-28 sm:pt-40">
            <h2 className="display text-3xl sm:text-4xl">The rest of the kit</h2>
            <div className="mt-8 sm:mt-12">
              <Kit />
            </div>
          </section>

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

          <section
            style={backdropStyle("iris")}
            className="set mt-28 flex flex-col items-center rounded-[1.75rem] px-6 py-20 text-center sm:mt-40 sm:py-28"
          >
            <Reveal>
              <h2 className="display mx-auto max-w-[14ch] text-[clamp(2.1rem,5vw,4rem)]">
                Your first take doesn&apos;t have to be good.
              </h2>
            </Reveal>
            <p className="mt-5 max-w-[36ch] text-lg">That&apos;s what Studio is for.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <StartButton />
              <ButtonLink href="/sign-in" variant="outline" className="h-12 px-6 text-base">
                <LogIn /> Sign in
              </ButtonLink>
            </div>
          </section>
        </div>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-start justify-between gap-x-12 gap-y-8 px-4 py-14 sm:px-7">
        <div className="flex max-w-[42ch] gap-4 text-soft">
          <Mark className="size-9 shrink-0" />
          <p>
            Named after the blimp, the quiet case film crews put around a camera so nobody hears it
            running.
          </p>
        </div>
        <nav aria-label="Footer" className="-mx-4 flex flex-wrap">
          {[...SECTIONS, { href: "/library", label: "Library" }].map(({ href, label }) => (
            <ButtonLink key={href} href={href}>
              {label}
            </ButtonLink>
          ))}
          <ButtonLink href={REPO_URL}>
            <GitHubMark className="size-4" /> GitHub
          </ButtonLink>
        </nav>
      </footer>
    </Room>
  );
}

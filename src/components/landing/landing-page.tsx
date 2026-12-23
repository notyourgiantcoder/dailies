import { ChevronDown, Library, Video } from "lucide-react";
import { RescueNotice } from "@/components/recorder/rescue-notice";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { Room } from "@/components/ui/room";
import { backdropStyle } from "@/lib/backdrops";
import { FeatureReel } from "./feature-reel";
import { delay, FocusText } from "./focus-text";
import { LensBackground } from "./lens-background";
import { StudioDemo } from "./studio-demo";

const QUESTIONS = [
  {
    question: "Do the people I send it to need anything?",
    answer: "No. The link opens in their browser. They can watch and comment without signing up.",
  },
  {
    question: "Does editing change the original?",
    answer:
      "Never. Edits are saved as settings beside the video, so you can undo a trim or move the camera back whenever you like.",
  },
  {
    question: "Which browsers can record?",
    answer:
      "Chrome and Edge on a Mac or Windows computer work best. Phones can record the camera, but they don't let websites record the screen.",
  },
  {
    question: "Who can see my video?",
    answer:
      "Anyone with the link. It isn't listed anywhere, and search engines are asked to skip it. Delete the video and the link stops working.",
  },
  {
    question: "What can't it do yet?",
    answer:
      "Recordings stop at 10 minutes, there are no captions or file downloads, and you place zooms yourself because a website can't see your clicks in other apps.",
  },
];

function StartButton() {
  return (
    <ButtonLink href="/record" variant="solid" className="h-12 px-6 text-base">
      <Video /> Start recording
    </ButtonLink>
  );
}

export function LandingPage() {
  return (
    <Room
      hasIntro
      background={<LensBackground />}
      actions={
        <ButtonLink href="/library" variant="outline">
          <Library /> Library
        </ButtonLink>
      }
    >
      <main>
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
          <section className="flex flex-col items-center pt-[clamp(1.5rem,7vh,5rem)] text-center">
            <RescueNotice />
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
            <div style={delay(1300)} className="focus-in mt-8">
              <StartButton />
            </div>
            <p style={delay(1400)} className="focus-in mt-4 text-sm text-soft">
              Free, with no account and nothing to install.
            </p>
          </section>

          <div style={delay(1050)} className="rise-up mt-[clamp(3rem,8vh,5rem)]">
            <StudioDemo />
          </div>
        </div>

        <div className="mt-28 sm:mt-40">
          <FeatureReel />
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
          <section className="mx-auto max-w-3xl pt-28 sm:pt-40">
            <h2 className="display text-3xl sm:text-4xl">Before you press record</h2>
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
            <div className="mt-8">
              <StartButton />
            </div>
          </section>
        </div>
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 py-10 text-sm text-soft sm:px-7">
        Named after dailies, the raw footage a film crew watches together each evening.
      </footer>
    </Room>
  );
}

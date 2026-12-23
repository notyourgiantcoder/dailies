import { ChevronDown, History, Library, Link2, type LucideIcon, Timer, Video } from "lucide-react";
import type { ReactNode } from "react";
import { RescueNotice } from "@/components/recorder/rescue-notice";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { Room } from "@/components/ui/room";
import { backdropStyle } from "@/lib/backdrops";
import { ControlsDemo } from "./controls-demo";
import { CrashDemo } from "./crash-demo";
import { delay, FocusText } from "./focus-text";
import { LensBackground } from "./lens-background";
import { StudioDemo } from "./studio-demo";
import { UploadTimeline } from "./upload-timeline";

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
      "There are no captions or file downloads, and you place zooms yourself because a website can't see your clicks in other apps.",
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
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-7">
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
            Share your screen in seconds. Then move your face, change the backdrop or zoom in, even
            after you&apos;ve sent the link.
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

        <div className="space-y-24 pt-28 sm:space-y-36 sm:pt-40">
          <Feature
            icon={Link2}
            title="Stop talking. The link's already there."
            body="The link exists before you say a word, and the video uploads to it while you're still recording. There's hardly anything left to wait for when you stop."
            demo={<UploadTimeline />}
          />
          <Feature
            icon={Timer}
            title="Keep an eye on the time, not on the tool."
            body="The clock, pause and stop sit in a notch at the top of the page. Prefer a bar at the bottom? Switch whenever you like. Try both here."
            demo={<ControlsDemo />}
            flipped
          />
          <Feature
            icon={History}
            title="Lose the tab. Keep the take."
            body="Every second or so, a copy is saved on your computer. If the browser crashes, come back and finish the upload to the same link."
            demo={<CrashDemo />}
          />
        </div>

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
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 py-10 text-sm text-soft sm:px-7">
        Named after dailies, the raw footage a film crew watches together each evening.
      </footer>
    </Room>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
  demo,
  flipped = false,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  demo: ReactNode;
  flipped?: boolean;
}) {
  return (
    <section
      className="grid items-center gap-x-16 gap-y-10 md:grid-cols-[5fr_7fr] md:data-flipped:grid-cols-[7fr_5fr]"
      data-flipped={flipped || undefined}
    >
      <Reveal className={flipped ? "md:order-2" : ""}>
        <Icon className="mb-5 size-9 text-accent" strokeWidth={1.75} />
        <h2 className="display text-3xl leading-[1.05] sm:text-[2.6rem]">{title}</h2>
        <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-soft">{body}</p>
      </Reveal>
      <Reveal>{demo}</Reveal>
    </section>
  );
}

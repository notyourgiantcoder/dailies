import { Plus } from "lucide-react";
import { Heading } from "./features/heading";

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
      "Free videos are kept for 7 days. To keep them longer, connect a bucket you own, such as Amazon S3, Cloudflare R2 or Backblaze B2, and new takes go straight there. Host Blimp yourself and you can use Google Drive too.",
  },
  {
    question: "What do I need to record?",
    answer:
      "An account, and the desktop app for Windows, macOS or Linux. Your coding agent can install it for you. No install? Record in Chrome or Edge instead.",
  },
  {
    question: "Who can see my video?",
    answer:
      "You choose. Public means anyone with the link, though it isn't listed anywhere and search engines are asked to skip it. Private means only you, your team and people you invite.",
  },
  {
    question: "Will my notes show up in the video?",
    answer:
      "Not on Windows: the teleprompter is left out of the recording. Linux can't leave it out, so there it shows. On a Mac, do a quick test take first, as newer versions of macOS may show it.",
  },
  {
    question: "What can't it do yet?",
    answer:
      "Recordings stop at 10 minutes, or 5 on free storage. Zoom that follows your cursor needs the desktop app, because browsers don't share where the cursor is. The desktop app isn't signed, so your computer asks you to confirm it the first time.",
  },
];

/** One answer open at a time. The browser closes the others, as they share a name. */
export function Questions() {
  return (
    <section className="fx-section">
      <Heading
        id="questions"
        eyebrow="Questions"
        title="Before you press record."
        quiet="The short answers."
      />
      <div className="ask">
        {QUESTIONS.map(({ question, answer }, index) => (
          <details key={question} name="questions" open={index === 0}>
            <summary>
              {question}
              <span aria-hidden="true">
                <Plus />
              </span>
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

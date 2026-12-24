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
      "Recordings stop at 10 minutes. Zoom that follows your cursor needs the desktop app, because browsers don't share where the cursor is. The desktop app isn't signed, so your computer asks you to confirm it the first time.",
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

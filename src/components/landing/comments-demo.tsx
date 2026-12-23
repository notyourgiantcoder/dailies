import { MessageCircle } from "lucide-react";
import { delay } from "./focus-text";

const NOTES = [
  { at: 18, time: "0:21", name: "Meera", text: "Love this opening.", startMs: 500 },
  { at: 47, time: "0:54", name: "Kabir", text: "Can we move this to Thursday?", startMs: 1200 },
  { at: 80, time: "1:32", name: "Anya", text: "Yes. Ship it.", startMs: 1900 },
];

/** A progress bar that picks up comments as it plays. */
export function CommentsDemo() {
  return (
    <div className="mat p-5 sm:p-8">
      <ul className="space-y-2.5 sm:space-y-3">
        {NOTES.map(({ time, name, text, startMs }) => (
          <li
            key={time}
            style={delay(startMs)}
            className="pop flex items-start gap-3 rounded-xl bg-hover p-3 sm:p-4"
          >
            <MessageCircle className="mt-0.5 size-5 shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{name}</span>
              {text}
            </span>
            <span className="text-sm tabular-nums text-soft">{time}</span>
          </li>
        ))}
      </ul>
      <div className="relative mt-6 h-2 rounded-full bg-line sm:mt-8">
        <span className="playthrough absolute inset-y-0 left-0 w-[86%] rounded-full bg-accent" />
        {NOTES.map(({ at, time, startMs }) => (
          <span
            key={time}
            style={{ left: `${at}%`, ...delay(startMs) }}
            className="pop absolute top-1/2 -mt-2 -ml-2 size-4 rounded-full border-[3px] border-accent bg-panel"
          />
        ))}
      </div>
    </div>
  );
}

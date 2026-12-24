"use client";

import { MARKS } from "@/components/editor/options";
import { Modal } from "./modal";

const GROUPS: { title: string; keys: [string[], string][] }[] = [
  {
    title: "Watching",
    keys: [
      [["Space"], "Play or pause"],
      [["K"], "Play or pause"],
      [["←", "→"], "Back or forward 5 seconds"],
      [["M"], "Mute or unmute"],
      [["F"], "Full screen"],
    ],
  },
  {
    title: "Studio",
    keys: [
      [["Space"], "Play or pause"],
      [["S"], "Split the clip at the playhead"],
      [["Delete"], "Remove what's selected"],
      [["←", "→"], "Back or forward 5 seconds, or nudge a drawing"],
      [["Ctrl", "Z"], "Undo"],
      [["Ctrl", "Shift", "Z"], "Redo"],
      [["Esc"], "Let go of what's selected"],
    ],
  },
  {
    title: "Screenshots",
    keys: [
      [["V"], "Select and move"],
      ...MARKS.map(({ key, label }): [string[], string] => [[key.toUpperCase()], label]),
    ],
  },
];

/** Every key Blimp listens for. On a Mac, Ctrl is ⌘. */
export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Keyboard shortcuts"
      description="On a Mac, use ⌘ where it says Ctrl."
      width="32rem"
    >
      <div className="space-y-5">
        {GROUPS.map(({ title, keys }) => (
          <section key={title}>
            <h3 className="mb-1.5 text-sm font-medium text-soft">{title}</h3>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {keys.map(([combo, what]) => (
                <li
                  key={`${combo.join("+")} ${what}`}
                  className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                >
                  <span>{what}</span>
                  <span className="flex shrink-0 gap-1">
                    {combo.map((key) => (
                      <kbd
                        key={key}
                        className="min-w-7 rounded-md border border-line border-b-2 bg-hover/60 px-1.5 py-0.5 text-center font-sans text-xs font-semibold"
                      >
                        {key}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}

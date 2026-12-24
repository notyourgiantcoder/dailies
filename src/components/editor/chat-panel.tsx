"use client";

import { ArrowUp, Bot, Check, CircleAlert, Sparkles, Undo2 } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { MAX_MESSAGE } from "@/lib/assistant";
import type { ChatMessage, Assistant } from "./use-assistant";
import type { Editor } from "./use-editor";

/** The AI in Studio: say what to change, and it makes the edit. */
export function ChatPanel({
  assistant,
  editor,
  hasWords,
  hasCamera,
}: {
  assistant: Assistant;
  editor: Editor;
  hasWords: boolean;
  hasCamera: boolean;
}) {
  const { messages, isThinking, ask } = assistant;
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, isThinking]);

  const send = (what: string) => {
    if (!what.trim() || isThinking) return;
    setText("");
    void ask(what.trim());
    field.current?.focus();
  };

  const ideas = hasWords
    ? [
        "Cut the pauses and the ums",
        "Add bold subtitles",
        "Keep only the most important part",
        "Make it vertical for phones",
      ]
    : [
        "Cut the pauses",
        "Make it vertical for phones",
        hasCamera ? "Move my camera to the top left" : "Give it a dark background",
        "Play it a bit faster",
      ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={list}
        role="log"
        aria-label="Chat with Blimp's AI"
        className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-3"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col">
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent [&_svg]:size-6">
                <Sparkles />
              </span>
              <h3 className="mt-4 font-semibold">Tell Blimp what to change</h3>
              <p className="mt-1.5 max-w-[30ch] text-sm text-soft">
                {hasWords
                  ? "It has read the script, so you can ask for cuts by what was said."
                  : "It can cut, zoom and restyle. With a script, it can also cut by what was said."}
              </p>
            </div>
            <ul aria-label="Ideas" className="grid gap-2">
              {ideas.map((idea) => (
                <li key={idea}>
                  <button
                    type="button"
                    onClick={() => send(idea)}
                    className="w-full rounded-xl bg-hover/60 px-3 py-2.5 text-left text-sm transition-colors hover:bg-hover"
                  >
                    {idea}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul className="grid gap-4">
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                onUndo={
                  message.edit && message.edit === editor.edit && editor.canUndo
                    ? editor.undo
                    : undefined
                }
              />
            ))}
            {isThinking && (
              <li className="flex items-center gap-2 text-sm text-soft">
                <Sparkles className="size-4 animate-pulse text-accent" /> Thinking…
              </li>
            )}
          </ul>
        )}
      </div>

      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          send(text);
        }}
        className="border-t border-line p-3"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-panel p-1.5 pl-3.5 transition-colors focus-within:border-accent">
          <textarea
            ref={field}
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE}
            aria-label="Ask for a change"
            placeholder="Ask for a change…"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              send(text);
            }}
            className="scroll-slim field-sizing-content max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[0.9375rem] leading-6 outline-none placeholder:text-soft"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!text.trim() || isThinking}
            className="glossy grid size-9 shrink-0 place-items-center rounded-xl disabled:opacity-40 [&_svg]:size-[1.125rem]"
          >
            <ArrowUp />
          </button>
        </div>
        <a
          href="/settings/agents"
          target="_blank"
          rel="noreferrer"
          className="mt-2 flex items-center justify-center gap-1.5 text-xs font-medium text-soft hover:text-ink [&_svg]:size-3.5"
        >
          <Bot /> Edit from Claude, Cursor or another agent
        </a>
      </form>
    </div>
  );
}

function Message({ message, onUndo }: { message: ChatMessage; onUndo?: () => void }) {
  if (message.role === "user") {
    return (
      <li className="ml-8 justify-self-end rounded-2xl rounded-br-md bg-hover px-3.5 py-2 text-[0.9375rem] break-words whitespace-pre-wrap">
        {message.text}
      </li>
    );
  }
  return (
    <li className="grid min-w-0 gap-2 text-[0.9375rem]">
      <p
        role={message.isError ? "alert" : undefined}
        className={`break-words whitespace-pre-wrap ${message.isError ? "font-medium text-[#c4283a]" : ""}`}
      >
        {message.text}
      </p>
      {(message.done.length > 0 || message.skipped.length > 0) && (
        <ul className="grid gap-1.5 rounded-xl bg-hover/60 p-3 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
          {message.done.map((line, index) => (
            <li key={`done-${index}`} className="flex gap-2">
              <Check className="text-accent" /> <span className="min-w-0 break-words">{line}</span>
            </li>
          ))}
          {message.skipped.map((line, index) => (
            <li key={`skipped-${index}`} className="flex gap-2 text-soft">
              <CircleAlert /> <span className="min-w-0 break-words">{line}</span>
            </li>
          ))}
        </ul>
      )}
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="flex items-center gap-1.5 justify-self-start rounded-lg px-1 text-sm font-medium text-soft hover:text-ink [&_svg]:size-4"
        >
          <Undo2 /> Undo this
        </button>
      )}
    </li>
  );
}

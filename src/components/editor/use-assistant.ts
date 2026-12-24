"use client";

import { nanoid } from "nanoid";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { applyActions, MAX_HISTORY, MAX_MESSAGE, type VideoFacts } from "@/lib/assistant";
import type { Edit } from "@/lib/edit";
import type { Editor } from "./use-editor";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  done: string[];
  skipped: string[];
  isError?: boolean;
  /** The edit right after this answer. While it's still the one on screen, it can be undone. */
  edit?: Edit;
};

/** What the model is told it said before, including what really came of it. */
const forModel = ({ role, text, done, skipped }: ChatMessage) => ({
  role,
  text: [
    text,
    done.length > 0 && `(Changed: ${done.join("; ")})`,
    skipped.length > 0 && `(Not done: ${skipped.join("; ")})`,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, MAX_MESSAGE),
});

/** The conversation with the AI in Studio. Its edits go through the editor, so undo works. */
export function useAssistant(
  recordingId: string,
  editor: Editor,
  facts: Omit<VideoFacts, "makeId">,
  readTime: () => number,
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const latest = useRef({ editor, facts, readTime, messages });
  useEffect(() => {
    latest.current = { editor, facts, readTime, messages };
  });

  const ask = useCallback(
    async (text: string) => {
      const said: ChatMessage = { id: nanoid(6), role: "user", text, done: [], skipped: [] };
      const history = [...latest.current.messages, said];
      setMessages(history);
      setIsThinking(true);
      let answer: ChatMessage;
      try {
        const { reply, actions } = await api.ask(recordingId, {
          messages: history
            .filter((message) => !message.isError)
            .slice(-MAX_HISTORY)
            .map(forModel),
          edit: latest.current.editor.edit,
          timeMs: Math.max(0, latest.current.readTime()),
        });
        // Applied to the edit as it is now, which may have moved on while the AI was thinking.
        const { editor, facts } = latest.current;
        const applied = applyActions(editor.edit, actions, { ...facts, makeId: () => nanoid(8) });
        const { done, skipped } = applied;
        if (done.length > 0) editor.change(() => applied.edit);
        answer = {
          id: nanoid(6),
          role: "assistant",
          text: reply || (done.length > 0 ? "Done." : "I couldn't do that."),
          done,
          skipped,
          edit: done.length > 0 ? applied.edit : undefined,
        };
      } catch (error) {
        const text = error instanceof Error ? error.message : "That didn't work. Try again.";
        answer = {
          id: nanoid(6),
          role: "assistant",
          text,
          done: [],
          skipped: [],
          isError: true,
        };
      }
      setMessages((current) => [...current, answer]);
      setIsThinking(false);
    },
    [recordingId],
  );

  return { messages, isThinking, ask };
}

export type Assistant = ReturnType<typeof useAssistant>;

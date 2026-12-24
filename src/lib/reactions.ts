import { z } from "zod";
import { MAX_DURATION_MS } from "./edit";

/** The row under the video, then the rest behind the + button. */
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥", "😮", "😢", "✅"] as const;
export const MORE_REACTIONS = [
  "👏",
  "🎉",
  "🙌",
  "💯",
  "🤔",
  "👀",
  "🚀",
  "😍",
  "🙏",
  "💡",
  "⭐",
  "👌",
];
export const REACTIONS = [...QUICK_REACTIONS, ...MORE_REACTIONS];

export const reactionSchema = z.object({
  emoji: z.enum(REACTIONS as [string, ...string[]]),
  atMs: z.number().min(0).max(MAX_DURATION_MS),
});

/** One emoji, at a moment in the video. */
export type Reaction = z.infer<typeof reactionSchema>;

import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { z } from "zod";
import { actionSchema, MAX_ACTIONS } from "@/lib/assistant";
import { ownerOfKey } from "@/server/agent-keys";
import { editVideo, listVideos, readVideo, renameVideo, undoVideo } from "@/server/agents";
import { HttpError } from "@/server/http";
import { siteOrigin } from "@/server/owner";

/**
 * Blimp as an MCP server, so someone's own AI agent can find and edit their videos. It signs in
 * with a key made in Settings, under AI agents.
 */

type Context = { http?: { authInfo?: { extra?: Record<string, unknown> } } };
type Result = { content: { type: "text"; text: string }[]; isError?: boolean };

const say = (value: unknown): Result => ({
  content: [
    { type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) },
  ],
});

/** Runs a tool for the person whose key was used. Problems come back as words the agent can read. */
const forOwner =
  <Input>(work: (userId: string, input: Input) => Promise<unknown>) =>
  async (input: Input, context: Context): Promise<Result> => {
    const userId = context.http?.authInfo?.extra?.userId;
    try {
      if (typeof userId !== "string") throw new HttpError(401, "That key isn't valid.");
      return say(await work(userId, input));
    } catch (error) {
      if (!(error instanceof HttpError)) console.error("An agent's request failed:", error);
      const text = error instanceof HttpError ? error.message : "Something broke on Blimp's side.";
      return { ...say(text), isError: true };
    }
  };

const id = z.string().describe("The video's id, from list_videos.");

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_videos",
      {
        title: "List videos",
        description: "Your Blimp videos, newest first, with their ids and share links.",
        inputSchema: z.object({
          search: z.string().optional().describe("Only videos with this in the title."),
        }),
        annotations: { readOnlyHint: true },
      },
      forOwner(async (userId, { search }) => listVideos(userId, await siteOrigin(), search)),
    );
    server.registerTool(
      "get_video",
      {
        title: "Read a video",
        description:
          "One video's transcript, summary, chapters and how it is edited now. Read this before editing.",
        inputSchema: z.object({ id }),
        annotations: { readOnlyHint: true },
      },
      forOwner(async (userId, input) => readVideo(userId, await siteOrigin(), input.id)),
    );
    server.registerTool(
      "edit_video",
      {
        title: "Edit a video",
        description:
          "Makes edits, in order: cuts, pauses and filler words, speed, zooms, layout, background, camera, subtitles, text and volume. The recording itself is never changed, and the share link shows the edit straight away. Times are seconds in the original video.",
        inputSchema: z.object({ id, actions: z.array(actionSchema).min(1).max(MAX_ACTIONS) }),
        annotations: { destructiveHint: false },
      },
      forOwner((userId, input) => editVideo(userId, input.id, input.actions)),
    );
    server.registerTool(
      "undo_edit",
      {
        title: "Undo the last edit",
        description: "Takes back the last edit_video, if nobody has changed the video since.",
        inputSchema: z.object({ id }),
        annotations: { destructiveHint: false },
      },
      forOwner(async (userId, input) => {
        await undoVideo(userId, input.id);
        return "Undone.";
      }),
    );
    server.registerTool(
      "rename_video",
      {
        title: "Rename a video",
        description: "Changes a video's title.",
        inputSchema: z.object({ id, title: z.string().trim().min(1).max(120) }),
        annotations: { destructiveHint: false, idempotentHint: true },
      },
      forOwner(async (userId, input) => {
        await renameVideo(userId, input.id, input.title);
        return `Renamed to “${input.title}”.`;
      }),
    );
  },
  { serverInfo: { name: "Blimp", version: "1.0.0" } },
);

const signedIn = withMcpAuth(
  handler,
  async (_request, key) => {
    const userId = await ownerOfKey(key);
    if (!key || !userId) return undefined;
    return { token: key, clientId: "blimp-key", scopes: [], extra: { userId } };
  },
  { required: true },
);

export { signedIn as GET, signedIn as POST };

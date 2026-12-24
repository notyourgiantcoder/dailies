import { z } from "zod";

/** A key that lets someone's AI agent see and edit their videos. The key itself is shown once. */
export type AgentKey = { id: string; name: string; createdAt: string; ending: string };

export const MAX_AGENT_KEYS = 10;
export const newAgentKeySchema = z.object({
  name: z.string().trim().min(1, "Give the key a name.").max(40),
});

export const MCP_PATH = "/api/mcp";

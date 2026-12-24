import type { Metadata } from "next";
import { AgentsSettings } from "@/components/settings/agents-settings";
import { MCP_PATH } from "@/lib/agent-keys";
import { listAgentKeys } from "@/server/agent-keys";
import { signedInOrRedirect, siteOrigin } from "@/server/owner";

export const metadata: Metadata = { title: "AI agents" };

export default async function Page() {
  await signedInOrRedirect("/settings/agents");
  const [keys, origin] = await Promise.all([listAgentKeys(), siteOrigin()]);
  return <AgentsSettings initial={keys} address={origin + MCP_PATH} />;
}

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { nanoid } from "nanoid";
import { type AgentKey, MAX_AGENT_KEYS } from "@/lib/agent-keys";
import { HttpError } from "./http";
import { getOwnerId, requireOwnerId } from "./owner";
import { store } from "./store";

/**
 * Keys for AI agents that connect over MCP. Only a hash is kept, so a key can't be read back,
 * by us or by anyone who gets hold of the records.
 */

type StoredKey = AgentKey & { hash: string };
type KeyList = { keys: StoredKey[] };

const PREFIX = "blimp_";
const listDoc = (userId: string) => `agent-keys/${userId}`;
const keyDoc = (hash: string) => `agent-key/${hash}`;
const hashOf = (key: string) => createHash("sha256").update(key).digest("hex");
const toPublic = ({ id, name, createdAt, ending }: StoredKey): AgentKey => ({
  id,
  name,
  createdAt,
  ending,
});

export async function listAgentKeys() {
  const userId = await requireOwnerId();
  return ((await store.readDoc<KeyList>(listDoc(userId)))?.keys ?? []).map(toPublic);
}

/** Whether the person signed in lets any agent in. False for someone who isn't. */
export async function hasAgentKeys() {
  const userId = await getOwnerId();
  if (!userId) return false;
  return ((await store.readDoc<KeyList>(listDoc(userId)))?.keys.length ?? 0) > 0;
}

/** Returns the key itself, this once. */
export async function createAgentKey(name: string) {
  const userId = await requireOwnerId();
  const secret = PREFIX + randomBytes(32).toString("base64url");
  const added: StoredKey = {
    id: nanoid(10),
    name,
    createdAt: new Date().toISOString(),
    ending: secret.slice(-4),
    hash: hashOf(secret),
  };
  await store.changeDoc<KeyList>(listDoc(userId), (current) => {
    const keys = current?.keys ?? [];
    if (keys.length >= MAX_AGENT_KEYS) {
      throw new HttpError(409, `You can have ${MAX_AGENT_KEYS} keys. Remove one first.`);
    }
    return { keys: [...keys, added] };
  });
  await store.changeDoc<{ userId: string }>(keyDoc(added.hash), () => ({ userId }));
  return { key: toPublic(added), secret };
}

export async function removeAgentKey(id: string) {
  const userId = await requireOwnerId();
  const list = await store.readDoc<KeyList>(listDoc(userId));
  const found = list?.keys.find((key) => key.id === id);
  if (!found) throw new HttpError(404, "That key is already gone.");
  // The key stops working first, so a failure halfway never leaves a hidden one that works.
  await store.changeDoc(keyDoc(found.hash), () => null);
  await store.changeDoc<KeyList>(listDoc(userId), (current) => {
    const keys = (current?.keys ?? []).filter((key) => key.id !== id);
    return keys.length > 0 ? { keys } : null;
  });
}

/** Whose key this is, or null when it isn't one. */
export async function ownerOfKey(secret: string | undefined) {
  if (!secret || !/^blimp_[\w-]{43}$/.test(secret)) return null;
  return (await store.readDoc<{ userId: string }>(keyDoc(hashOf(secret))))?.userId ?? null;
}

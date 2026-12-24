"use client";

import { Bot, Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AgentKey } from "@/lib/agent-keys";
import { formatDate } from "@/lib/format";
import { FIELD, SettingsCard, SettingsHeading } from "./settings-frame";

const EXAMPLES = [
  "Find my latest Blimp video, cut the pauses and add subtitles.",
  "In my Blimp demo, cut the part about pricing and make it vertical.",
];

async function send<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? "That didn't work. Try again.");
  return body as T;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "That didn't work. Try again.";

/** Keys that let someone's own AI agent find and edit their videos, and how to connect it. */
export function AgentsSettings({ initial, address }: { initial: AgentKey[]; address: string }) {
  const [keys, setKeys] = useState(initial);
  const [name, setName] = useState("");
  const [made, setMade] = useState<{ name: string; secret: string } | null>(null);
  const [isMaking, setIsMaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const make = async (event: FormEvent) => {
    event.preventDefault();
    setIsMaking(true);
    setError(null);
    try {
      const { key, secret } = await send<{ key: AgentKey; secret: string }>("/api/agent-keys", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() || "My agent" }),
      });
      setKeys((current) => [...current, key]);
      setMade({ name: key.name, secret });
      setName("");
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setIsMaking(false);
    }
  };

  return (
    <>
      <SettingsHeading
        title="AI agents"
        description="Let Claude Code, Cursor or another agent find and edit your videos. Blimp is an MCP server, and each agent signs in with a key you make here."
      />

      <SettingsCard
        title="Make a key"
        description="Anyone with the key can see, edit and rename your videos, and edit your team's videos if they know the link. They can't delete anything. Remove the key at any time."
      >
        <form onSubmit={make} className="flex flex-wrap gap-2">
          <input
            aria-label="What the key is for"
            placeholder="What it's for, such as Claude Code"
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${FIELD} min-w-0 flex-1 basis-56`}
          />
          <Button type="submit" variant="accent" disabled={isMaking}>
            <Plus /> {isMaking ? "Making…" : "Make a key"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-[#c4283a]">
            {error}
          </p>
        )}
      </SettingsCard>

      {made && <Connect key={made.secret} {...made} address={address} />}

      <SettingsCard title="Your keys">
        {keys.length === 0 ? (
          <p className="text-sm text-soft">No keys yet, so no agent can reach your videos.</p>
        ) : (
          <ul className="divide-y divide-line">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent [&_svg]:size-5">
                  <KeyRound />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{key.name}</p>
                  <p className="text-sm text-soft">
                    Ends in {key.ending} · made {formatDate(key.createdAt, "UTC")}
                  </p>
                </div>
                <RemoveKey
                  name={key.name}
                  onConfirm={async () => {
                    await send(`/api/agent-keys/${key.id}`, { method: "DELETE" });
                    setKeys((current) => current.filter((other) => other.id !== key.id));
                    setMade((current) => (current?.secret.endsWith(key.ending) ? null : current));
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard title="Then ask it something like">
        <ul className="grid gap-2">
          {EXAMPLES.map((example) => (
            <li
              key={example}
              className="flex items-start gap-3 rounded-xl bg-hover/60 px-3 py-2.5 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-accent"
            >
              <Bot /> {example}
            </li>
          ))}
        </ul>
      </SettingsCard>
    </>
  );
}

/** The new key, inside the commands that use it. It can't be shown again. */
function Connect({ name, secret, address }: { name: string; secret: string; address: string }) {
  const config = JSON.stringify(
    { mcpServers: { blimp: { url: address, headers: { Authorization: `Bearer ${secret}` } } } },
    null,
    2,
  );
  return (
    <SettingsCard
      title={`Connect ${name}`}
      description="Copy this now. For your safety, Blimp can't show the key again."
      className="ring-2 ring-accent/40"
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <Snippet
          title="Claude Code"
          note="Run this in a terminal."
          code={`claude mcp add --transport http blimp ${address} --header "Authorization: Bearer ${secret}"`}
        />
        <Snippet title="Cursor" note="Put this in ~/.cursor/mcp.json." code={config} />
        <Snippet
          title="Anything else"
          note={`The address is ${address}. This is the key.`}
          code={secret}
        />
      </div>
    </SettingsCard>
  );
}

function Snippet({ title, note, code }: { title: string; note: string; code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <section aria-label={title}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm break-words text-soft">{note}</p>
        </div>
        <Button variant="outline" onClick={copy} aria-label={`Copy for ${title}`}>
          {state === "copied" ? <Check /> : <Copy />}
          {state === "copied" ? "Copied" : state === "failed" ? "Select it" : "Copy"}
        </Button>
      </div>
      <pre className="scroll-slim mt-2 overflow-x-auto rounded-xl bg-[#15161a] p-3.5 text-[0.8125rem] leading-6 text-white/90 select-all">
        <code>{code}</code>
      </pre>
    </section>
  );
}

function RemoveKey({ name, onConfirm }: { name: string; onConfirm: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <AlertDialog.Root onOpenChange={() => setError(null)}>
      <AlertDialog.Trigger asChild>
        <Button variant="outline" aria-label={`Remove ${name}`}>
          <Trash2 /> <span className="max-sm:sr-only">Remove</span>
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-[rgb(20_22_28/0.38)] backdrop-blur-[3px]" />
        <AlertDialog.Content className="mat fixed top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 p-6 text-ink">
          <AlertDialog.Title className="text-lg font-semibold">Remove {name}?</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-soft">
            The agent using this key can&apos;t reach your videos any more. Edits it already made
            stay.
          </AlertDialog.Description>
          {error && (
            <p role="alert" className="mt-3 font-medium">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button>Keep it</Button>
            </AlertDialog.Cancel>
            <Button
              variant="accent"
              onClick={() => onConfirm().catch((failure) => setError(messageOf(failure)))}
            >
              Remove
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

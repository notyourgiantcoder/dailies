"use client";

import { Cloud, HardDrive, Loader2, Trash2 } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AccountState, S3SettingsInput } from "@/lib/storage";
import { Select } from "@/components/ui/select";

type Account = Pick<AccountState, "storage" | "canUseDrive">;

/** Common services, so most people only paste a bucket name and two keys. */
const PROVIDERS = [
  {
    id: "r2",
    label: "Cloudflare R2",
    endpoint: "https://ACCOUNT_ID.r2.cloudflarestorage.com",
    region: "auto",
  },
  { id: "aws", label: "Amazon S3", endpoint: "", region: "us-east-1" },
  {
    id: "b2",
    label: "Backblaze B2",
    endpoint: "https://s3.us-west-004.backblazeb2.com",
    region: "us-west-004",
  },
  {
    id: "wasabi",
    label: "Wasabi",
    endpoint: "https://s3.us-east-1.wasabisys.com",
    region: "us-east-1",
  },
  { id: "other", label: "Other (MinIO…)", endpoint: "https://", region: "us-east-1" },
] as const;

async function send<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? "That didn't work. Try again.");
  return body as T;
}

export function StoragePanel({ initial, siteOrigin }: { initial: Account; siteOrigin: string }) {
  const [account, setAccount] = useState(initial);
  const [corsNote, setCorsNote] = useState(false);
  const { storage } = account;

  return (
    <div className="mt-10 grid gap-6">
      {storage ? (
        <section className="mat flex flex-wrap items-center gap-4 p-5">
          <span className="grid size-12 place-items-center rounded-xl bg-accent/10 text-accent [&_svg]:size-6">
            {storage.kind === "drive" ? <Cloud /> : <HardDrive />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-soft">
              {storage.kind === "drive" ? "Google Drive" : "S3-compatible bucket"} · new videos go
              here
            </p>
            <p className="truncate text-lg font-semibold">{storage.label}</p>
          </div>
          <Disconnect
            label={storage.label}
            onConfirm={async () =>
              setAccount(await send<Account>(`/api/storage/${storage.id}`, { method: "DELETE" }))
            }
          />
        </section>
      ) : (
        <p role="status" className="rounded-2xl bg-accent/10 px-5 py-4 font-medium text-accent">
          Connect somewhere to keep your videos, and recording in the desktop app unlocks.
        </p>
      )}

      {corsNote && <CorsHelp siteOrigin={siteOrigin} />}

      <h2 className="mt-4 text-xl font-semibold">
        {storage ? "Switch to somewhere else" : "Choose where your videos go"}
      </h2>
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <DriveCard canUseDrive={account.canUseDrive} />
        <BucketCard
          onConnected={(next, corsSet) => {
            setAccount(next);
            setCorsNote(!corsSet);
          }}
        />
      </div>
    </div>
  );
}

function DriveCard({ canUseDrive }: { canUseDrive: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const connect = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const { url } = await send<{ url: string }>("/api/storage/google/link", { method: "POST" });
      // In the desktop app this opens the normal browser, where Google allows signing in.
      if (window.dailiesDesktop) window.open(url);
      else window.location.href = url;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work.");
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <section className="mat flex flex-col gap-3 p-5">
      <h3 className="flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:text-accent">
        <Cloud /> Google Drive
      </h3>
      <p className="text-soft">
        Sign in with Google and videos go into a Blimp folder in your Drive. Blimp can only see the
        files it made, and they stay private.
      </p>
      <span className="flex-1" />
      <Button variant="solid" disabled={!canUseDrive || isBusy} onClick={connect}>
        {isBusy ? <Loader2 className="animate-spin" /> : <Cloud />} Connect Google Drive
      </Button>
      {!canUseDrive && (
        <p className="text-sm text-soft">This site hasn&apos;t been set up for Google Drive yet.</p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-live">
          {error}
        </p>
      )}
    </section>
  );
}

function BucketCard({
  onConnected,
}: {
  onConnected: (account: Account, corsSet: boolean) => void;
}) {
  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]>(PROVIDERS[0]);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const settings: S3SettingsInput = {
      endpoint: String(form.get("endpoint") ?? ""),
      region: String(form.get("region") ?? ""),
      bucket: String(form.get("bucket") ?? ""),
      accessKeyId: String(form.get("accessKeyId") ?? ""),
      secretAccessKey: String(form.get("secretAccessKey") ?? ""),
    };
    setIsBusy(true);
    setError(null);
    try {
      const { account, corsSet } = await send<{ account: Account; corsSet: boolean }>(
        "/api/storage/s3",
        { method: "POST", body: JSON.stringify(settings) },
      );
      onConnected(account, corsSet);
      event.currentTarget?.reset();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn't work.");
    } finally {
      setIsBusy(false);
    }
  };

  const field =
    "h-10 w-full rounded-xl border border-line bg-panel px-3 text-sm placeholder:text-soft focus-visible:outline-offset-0";
  return (
    <section className="mat p-5">
      <h3 className="flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:text-accent">
        <HardDrive /> Your own bucket
      </h3>
      <p className="mt-1 text-soft">Any S3-compatible storage. Blimp checks it before saving.</p>
      <form key={provider.id} onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1 text-sm font-medium sm:col-span-2">
          <label htmlFor="storage-service">Service</label>
          <Select
            id="storage-service"
            label="Service"
            value={provider.id}
            onChange={(id) => setProvider(PROVIDERS.find((each) => each.id === id) ?? PROVIDERS[0])}
            choices={PROVIDERS.map(({ id, label }) => ({ value: id, label }))}
            className="w-full"
          />
        </div>
        {provider.id !== "aws" && (
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            Endpoint
            <input name="endpoint" required defaultValue={provider.endpoint} className={field} />
          </label>
        )}
        <label className="grid gap-1 text-sm font-medium">
          Bucket
          <input
            name="bucket"
            required
            placeholder="my-videos"
            autoComplete="off"
            className={field}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Region
          <input name="region" required defaultValue={provider.region} className={field} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Access key ID
          <input
            name="accessKeyId"
            required
            autoComplete="off"
            spellCheck={false}
            className={field}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Secret access key
          <input
            name="secretAccessKey"
            type="password"
            required
            autoComplete="off"
            className={field}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm font-medium text-live sm:col-span-2">
            {error}
          </p>
        )}
        <Button type="submit" variant="solid" disabled={isBusy} className="sm:col-span-2">
          {isBusy ? <Loader2 className="animate-spin" /> : <HardDrive />}
          {isBusy ? "Checking the bucket…" : "Connect bucket"}
        </Button>
        <p className="text-xs text-soft sm:col-span-2">
          Use a key that can only reach this bucket. It&apos;s stored encrypted and never sent to
          anyone&apos;s browser.
        </p>
      </form>
    </section>
  );
}

/** Shown when the key wasn't allowed to set the bucket's CORS rules itself. */
function CorsHelp({ siteOrigin }: { siteOrigin: string }) {
  const rules = JSON.stringify(
    [
      {
        AllowedOrigins: [siteOrigin],
        AllowedMethods: ["GET", "PUT", "HEAD"],
        AllowedHeaders: ["*"],
        ExposeHeaders: ["ETag"],
        MaxAgeSeconds: 3600,
      },
    ],
    null,
    2,
  );
  return (
    <section role="status" className="mat border-l-4 border-[#d97a1c] p-5">
      <h2 className="font-semibold">One more step: let Blimp reach the bucket</h2>
      <p className="mt-1 text-sm text-soft">
        The key couldn&apos;t change the bucket&apos;s CORS settings, so uploads will be refused
        until you paste this into them in your storage dashboard.
      </p>
      <pre className="hardware mt-3 overflow-x-auto rounded-xl p-4 text-xs">{rules}</pre>
    </section>
  );
}

function Disconnect({ label, onConfirm }: { label: string; onConfirm: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <AlertDialog.Root onOpenChange={() => setError(null)}>
      <AlertDialog.Trigger asChild>
        <Button variant="outline">
          <Trash2 /> Disconnect
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-[rgb(24_12_60/0.38)] backdrop-blur-[3px]" />
        <AlertDialog.Content className="mat fixed top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 p-6 text-ink">
          <AlertDialog.Title className="text-lg font-semibold">
            Disconnect {label}?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-soft">
            Blimp forgets how to reach it. Videos saved there stay in your storage, but their Blimp
            links stop playing. You can&apos;t record until you connect somewhere again.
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
              onClick={() =>
                onConfirm().catch((failure: unknown) =>
                  setError(failure instanceof Error ? failure.message : "That didn't work."),
                )
              }
            >
              Disconnect
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

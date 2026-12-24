"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import { Cloud, ExternalLink, HardDrive, Loader2, LogOut, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Mark } from "@/components/ui/mark";
import type { DesktopBridge } from "@/lib/desktop";
import type { AccountState } from "@/lib/storage";

const POLL_MS = 1500;
const GIVE_UP_MS = 5 * 60 * 1000;

async function fetchAccount() {
  const response = await fetch("/api/account", { cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()) as AccountState;
}

/** Who is signed in, checked again whenever the window comes back into focus. */
function useAccountState() {
  const [account, setAccount] = useState<AccountState | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(
    () =>
      fetchAccount().then(
        (fresh) => {
          setAccount(fresh);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [],
  );
  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  return { account, failed, refresh };
}

const randomCode = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/**
 * Recording waits only for signing in. Storage can come later: until it's connected, videos are
 * free ones in Blimp's own space, and Studio asks for storage before they're edited. While free
 * videos are paused, storage comes first.
 */
export function AccountGate({
  desktop,
  children,
}: {
  desktop: DesktopBridge;
  children: (account: AccountState & { refresh: () => Promise<void> }) => ReactNode;
}) {
  const { account, failed, refresh } = useAccountState();
  const needsStorage = Boolean(account && !account.storage && account.canRecordFree === false);
  const isReady = Boolean(account?.signedIn && !needsStorage);

  // The camera bubble belongs to the launcher; it hides until recording is possible.
  useEffect(() => {
    if (!isReady) desktop.setCamera(null);
  }, [desktop, isReady]);

  if (isReady && account) return children({ ...account, refresh });
  return (
    <Shell desktop={desktop}>
      {!account ? (
        failed ? (
          <Message title="Blimp can't reach the internet">
            Check your connection. It tries again when you come back to this window.
          </Message>
        ) : (
          <Loader2 className="m-auto size-6 animate-spin text-soft" />
        )
      ) : !account.signedIn ? (
        <SignInStep desktop={desktop} onSignedIn={refresh} />
      ) : (
        <StorageStep desktop={desktop} account={account} onCheck={refresh} />
      )}
    </Shell>
  );
}

function Shell({ desktop, children }: { desktop: DesktopBridge; children: ReactNode }) {
  return (
    <div className="h-dvh p-2.5 select-none">
      <div className="launcher kit flex h-full flex-col overflow-hidden rounded-[1.35rem]">
        <header className="flex h-13 shrink-0 items-center gap-2 pr-2 pl-4 [-webkit-app-region:drag]">
          <Mark className="size-8" />
          <span className="display text-[1.0625rem]">Blimp</span>
          <span className="flex-1" />
          <button
            type="button"
            aria-label="Hide"
            title="Hide"
            onClick={() => desktop.hide()}
            className="grid size-8 place-items-center rounded-full text-soft transition-colors [-webkit-app-region:no-drag] hover:bg-hover hover:text-ink [&_svg]:size-[1.0625rem]"
          >
            <X />
          </button>
        </header>
        <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
          {children}
        </main>
      </div>
    </div>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="my-auto px-2 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-soft">{children}</p>
    </div>
  );
}

/** Signs in through the normal browser, then picks up the session here. */
function SignInStep({
  desktop,
  onSignedIn,
}: {
  desktop: DesktopBridge;
  onSignedIn: () => Promise<void>;
}) {
  const { signIn } = useSignIn();
  const [phase, setPhase] = useState<"idle" | "waiting" | "finishing">("idle");
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const start = () => {
    stop.current();
    const code = randomCode();
    setError(null);
    setPhase("waiting");
    desktop.openInBrowser(`${location.origin}/desktop/connect?code=${code}`);

    const startedAt = Date.now();
    let timer = 0;
    let isStopped = false;
    stop.current = () => {
      isStopped = true;
      clearTimeout(timer);
    };
    const poll = async () => {
      if (isStopped) return;
      if (Date.now() - startedAt > GIVE_UP_MS) {
        setPhase("idle");
        return setError("That took too long. Press Sign in again.");
      }
      const response = await fetch(`/api/desktop/handoff?code=${code}`, {
        cache: "no-store",
      }).catch(() => null);
      if (response?.status === 200) {
        const { ticket } = (await response.json()) as { ticket: string };
        setPhase("finishing");
        const result = await signIn.ticket({ ticket });
        if (!result.error && signIn.status === "complete") {
          await signIn.finalize();
          await onSignedIn();
          return;
        }
        setPhase("idle");
        return setError("Signing in didn't finish. Press Sign in again.");
      }
      timer = window.setTimeout(poll, POLL_MS);
    };
    timer = window.setTimeout(poll, POLL_MS);
  };

  return (
    <>
      <div className="mt-6 px-2 text-center">
        <Mark className="mx-auto size-16" />
        <h1 className="display mt-5 text-2xl">Sign in to record</h1>
        <p className="mt-2 text-sm text-soft">
          Your browser opens so you can sign in or make an account. Then come back here.
        </p>
      </div>
      <span className="flex-1" />
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-live/15 px-3 py-2 text-sm font-medium text-[#c4283a]"
        >
          {error}
        </p>
      )}
      {phase === "idle" ? (
        <button type="button" onClick={start} className="start-button">
          <ExternalLink className="size-[1.125rem]" /> Sign in with your browser
        </button>
      ) : (
        <div className="grid gap-2">
          <p role="status" className="flex items-center justify-center gap-2 text-sm font-medium">
            <Loader2 className="size-4 animate-spin" />
            {phase === "waiting" ? "Waiting for your browser…" : "Signing in…"}
          </p>
          {phase === "waiting" && (
            <button
              type="button"
              onClick={start}
              className="text-center text-xs font-semibold text-soft underline hover:text-ink"
            >
              Open the browser again
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Signed in, but nowhere to keep videos yet. Settings open in a window of their own. */
function StorageStep({
  desktop,
  account,
  onCheck,
}: {
  desktop: DesktopBridge;
  account: AccountState;
  onCheck: () => Promise<void>;
}) {
  // While the settings window is open, keep checking, so this moves on by itself.
  useEffect(() => {
    const timer = setInterval(onCheck, 3000);
    return () => clearInterval(timer);
  }, [onCheck]);
  return (
    <>
      <div className="mt-4 px-2 text-center">
        <h1 className="display text-2xl">Where should videos go?</h1>
        <p className="mt-2 text-sm text-soft">
          Blimp saves to storage you own. Connect one and recording unlocks.
        </p>
      </div>
      <div className="card grid">
        <Choice icon={<Cloud />} title="Google Drive" detail="Sign in with Google. Two clicks." />
        <Choice
          icon={<HardDrive />}
          title="Your own bucket"
          detail="S3, R2, B2, Wasabi or MinIO."
        />
      </div>
      <span className="flex-1" />
      <button type="button" onClick={() => desktop.open("/settings")} className="start-button">
        Choose storage
      </button>
      <AccountLine email={account.user?.email ?? ""} />
    </>
  );
}

function Choice({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className="flex items-center gap-3 p-2.5">
      <span className="row-icon">{icon}</span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-soft">{detail}</span>
      </span>
    </div>
  );
}

/** Who's signed in, with a way out. */
export function AccountLine({ email }: { email: string }) {
  const { signOut } = useClerk();
  return (
    <p className="flex items-center justify-center gap-1.5 text-xs text-soft">
      <span className="truncate">{email}</span>·
      <button
        type="button"
        onClick={() => void signOut({ redirectUrl: "/desktop" })}
        className="inline-flex items-center gap-1 font-semibold hover:text-ink [&_svg]:size-3"
      >
        <LogOut /> Sign out
      </button>
    </p>
  );
}

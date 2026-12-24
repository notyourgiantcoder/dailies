"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { Camera, LogOut, Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatars";
import { Button } from "@/components/ui/button";
import { useDesktop } from "@/lib/desktop";
import { FIELD, SettingsCard, SettingsHeading } from "./settings-frame";

/** Your name and picture, which teammates and viewers see, and the email you sign in with. */
export function ProfileSettings() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const desktop = useDesktop();
  const picker = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setIsBusy(true);
    setStatus(null);
    try {
      await action();
      setStatus({ text: done });
    } catch (failure) {
      setStatus({ text: messageOf(failure), isError: true });
    } finally {
      setIsBusy(false);
    }
  };

  if (!isLoaded || !user) {
    return (
      <>
        <SettingsHeading title="Profile" description="Loading your profile…" />
        <div className="mat mt-6 h-64 animate-pulse" />
      </>
    );
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(
      () =>
        user.update({
          firstName: String(form.get("firstName")).trim(),
          lastName: String(form.get("lastName")).trim(),
        }),
      "Your name is saved.",
    );
  };

  const person = {
    userId: user.id,
    name: user.fullName || user.primaryEmailAddress?.emailAddress || "You",
    imageUrl: user.hasImage ? user.imageUrl : null,
  };

  return (
    <>
      <SettingsHeading
        title="Profile"
        description="How you show up to teammates, and beside your comments and videos."
      />

      <SettingsCard title="Picture">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar person={person} size={64} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={isBusy} onClick={() => picker.current?.click()}>
              <Camera /> {user.hasImage ? "Change picture" : "Add a picture"}
            </Button>
            {user.hasImage && (
              <Button
                disabled={isBusy}
                onClick={() =>
                  void run(() => user.setProfileImage({ file: null }), "Your picture is removed.")
                }
              >
                <Trash2 /> Remove
              </Button>
            )}
          </div>
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void run(() => user.setProfileImage({ file }), "Your picture is saved.");
            }}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Name">
        <form key={user.updatedAt?.getTime()} onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">
            First name
            <input
              name="firstName"
              defaultValue={user.firstName ?? ""}
              required
              maxLength={60}
              autoComplete="given-name"
              className={FIELD}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Last name
            <input
              name="lastName"
              defaultValue={user.lastName ?? ""}
              maxLength={60}
              autoComplete="family-name"
              className={FIELD}
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" variant="solid" disabled={isBusy}>
              Save name
            </Button>
          </div>
        </form>
      </SettingsCard>

      <SettingsCard
        title="Email"
        description="You sign in with this, and teammates invite you by it."
      >
        <input
          readOnly
          aria-label="Email"
          value={user.primaryEmailAddress?.emailAddress ?? ""}
          className={FIELD}
        />
      </SettingsCard>

      {status && (
        <p
          role={status.isError ? "alert" : "status"}
          className={`mt-4 rounded-xl px-3 py-2.5 text-sm ${status.isError ? "bg-live/15 font-medium text-[#c4283a]" : "bg-accent/10"}`}
        >
          {status.text}
        </p>
      )}

      <SettingsCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Sign out</h2>
            <p className="text-sm text-soft">Your videos stay where they are.</p>
          </div>
          <Button
            variant="outline"
            onClick={() => void signOut({ redirectUrl: desktop ? "/sign-in" : "/" })}
          >
            <LogOut /> Sign out
          </Button>
        </div>
      </SettingsCard>
    </>
  );
}

/** Clerk explains its refusals in `errors`; anything else has a message. */
function messageOf(failure: unknown) {
  const clerk = failure as { errors?: { longMessage?: string; message?: string }[] };
  return (
    clerk.errors?.[0]?.longMessage ??
    clerk.errors?.[0]?.message ??
    (failure instanceof Error ? failure.message : "That didn't work. Try again.")
  );
}

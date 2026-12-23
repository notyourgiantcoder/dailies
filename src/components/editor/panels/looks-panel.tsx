"use client";

import { Trash2 } from "lucide-react";
import { nanoid } from "nanoid";
import { type FormEvent, useEffect, useState } from "react";
import { z } from "zod";
import { BackgroundSwatch } from "@/components/ui/background-swatch";
import { Button, IconButton } from "@/components/ui/button";
import { type Edit, lookSchema } from "@/lib/edit";
import { STORAGE_NAME } from "@/lib/storage-name";
import { Section } from "../controls";
import type { ChangeEdit } from "../use-editor";

const KEY = `${STORAGE_NAME}:looks`;
const savedLookSchema = z.object({ id: z.string(), name: z.string(), look: lookSchema });
type SavedLook = z.infer<typeof savedLookSchema>;

function readLooks(): SavedLook[] {
  try {
    return z.array(savedLookSchema).parse(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

function writeLooks(looks: SavedLook[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(looks));
  } catch {
    // Storage is blocked, so looks last until the page closes.
  }
}

/** Saves the styling of one video so the next one can wear it. */
export function LooksPanel({ edit, change }: { edit: Edit; change: ChangeEdit }) {
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [name, setName] = useState("");
  // Read after mount, because the server can't know what this browser has saved.
  useEffect(() => {
    const timer = setTimeout(() => setLooks(readLooks()));
    return () => clearTimeout(timer);
  }, []);
  const update = (next: SavedLook[]) => {
    setLooks(next);
    writeLooks(next);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    update([{ id: nanoid(8), name: name.trim(), look: lookSchema.parse(edit) }, ...looks]);
    setName("");
  };
  const apply = ({ look }: SavedLook) =>
    change((current) => ({
      ...current,
      ...look,
      // An uploaded picture belongs to the video it was uploaded for.
      background: look.background.type === "image" ? current.background : look.background,
    }));

  return (
    <Section title="Looks">
      <p className="text-sm text-soft">
        Save this background, frame and camera, then use them on your next video.
      </p>
      <form onSubmit={save} className="flex gap-2">
        <input
          aria-label="Name for this look"
          placeholder="Name this look"
          required
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="field"
        />
        <Button type="submit" variant="solid" disabled={!name.trim()}>
          Save
        </Button>
      </form>
      <ul className="space-y-1">
        {looks.map((saved) => (
          <li key={saved.id} className="-mx-1.5 flex items-center rounded-xl hover:bg-hover">
            <button
              type="button"
              onClick={() => apply(saved)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left font-medium"
            >
              <span className="h-9 w-14 shrink-0 overflow-hidden rounded-md">
                <BackgroundSwatch background={saved.look.background} />
              </span>
              <span className="truncate">{saved.name}</span>
            </button>
            <IconButton
              label={`Delete the look ${saved.name}`}
              onClick={() => update(looks.filter(({ id }) => id !== saved.id))}
            >
              <Trash2 />
            </IconButton>
          </li>
        ))}
      </ul>
    </Section>
  );
}

"use client";

import { useState } from "react";
import { api } from "@/lib/api";

const STYLES = {
  large: "display w-full text-2xl leading-tight break-words sm:text-[2rem]",
  small: "w-full max-w-md font-semibold",
};

/** Plain heading for viewers. The owner can click it and type. */
export function Title({
  recordingId,
  title,
  isOwner,
  isSmall = false,
  onSaved,
}: {
  recordingId: string;
  title: string;
  isOwner: boolean;
  isSmall?: boolean;
  onSaved?: (title: string) => void;
}) {
  const style = isSmall ? STYLES.small : STYLES.large;
  const [value, setValue] = useState(title);
  const [saved, setSaved] = useState(title);

  if (!isOwner) return <h1 className={style}>{title}</h1>;

  const save = async () => {
    const next = value.trim();
    if (!next) return setValue(saved);
    if (next === saved) return;
    try {
      await api.updateRecording(recordingId, { title: next });
      setSaved(next);
      onSaved?.(next);
    } catch {
      setValue(saved);
    }
  };

  return (
    <h1>
      <textarea
        aria-label="Title"
        rows={1}
        value={value}
        maxLength={120}
        ref={fitHeight}
        onChange={(event) => {
          setValue(event.target.value.replace(/\n/g, " "));
          fitHeight(event.target);
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
        className={`${style} -mx-2 block resize-none overflow-hidden rounded-lg bg-transparent px-2 py-1 hover:bg-hover focus-visible:outline-offset-0`}
      />
    </h1>
  );
}

/** A long title wraps onto more lines instead of being cut off. */
function fitHeight(field: HTMLTextAreaElement | null) {
  if (!field) return;
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

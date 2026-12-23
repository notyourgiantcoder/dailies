"use client";

import { useState } from "react";
import { api } from "@/lib/api";

const STYLE = "display w-full text-2xl sm:text-3xl";

/** Plain heading for viewers. The owner can click it and type. */
export function Title({
  recordingId,
  title,
  isOwner,
}: {
  recordingId: string;
  title: string;
  isOwner: boolean;
}) {
  const [value, setValue] = useState(title);
  const [saved, setSaved] = useState(title);

  if (!isOwner) return <h1 className={STYLE}>{title}</h1>;

  const save = async () => {
    const next = value.trim();
    if (!next) return setValue(saved);
    if (next === saved) return;
    try {
      await api.updateRecording(recordingId, { title: next });
      setSaved(next);
    } catch {
      setValue(saved);
    }
  };

  return (
    <h1>
      <input
        aria-label="Title"
        value={value}
        maxLength={120}
        onChange={(event) => setValue(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className={`${STYLE} -mx-2 rounded-lg bg-transparent px-2 py-1 hover:bg-hover focus-visible:outline-offset-0`}
      />
    </h1>
  );
}

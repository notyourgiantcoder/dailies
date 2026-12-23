"use client";

import { type ChangeEvent, type KeyboardEvent, useState } from "react";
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

  const box = "rounded-lg px-2 py-1";
  const field = {
    "aria-label": "Title",
    value,
    maxLength: 120,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValue(event.target.value.replace(/\n/g, " ")),
    onBlur: save,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      event.currentTarget.blur();
    },
    className: `${style} ${box} bg-transparent text-ellipsis hover:bg-hover focus-visible:outline-offset-0`,
  };

  if (isSmall) {
    return (
      <h1 className="-mx-2">
        <input {...field} />
      </h1>
    );
  }
  return (
    // The hidden copy of the words makes the box as tall as they need.
    <h1 className="-mx-2 grid *:[grid-area:1/1]">
      <span aria-hidden className={`${style} ${box} invisible break-words whitespace-pre-wrap`}>
        {value}{" "}
      </span>
      <textarea {...field} rows={1} className={`${field.className} resize-none overflow-hidden`} />
    </h1>
  );
}

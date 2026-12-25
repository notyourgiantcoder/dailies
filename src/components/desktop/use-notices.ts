"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Notices } from "@/lib/notices";
import { STORAGE_NAME } from "@/lib/storage-name";
import { usePolling } from "@/lib/use-polling";

const SEEN_KEY = `${STORAGE_NAME}:notices-seen`;
/** Looking reads every recent video's comments, so it isn't done often. */
const EVERY_MS = 5 * 60_000;

/** What's new for you, and whether you've seen it. */
export function useNotices() {
  const [notices, setNotices] = useState<Notices | null>(null);
  const [seenAt, setSeenAt] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) ?? "";
    } catch {
      return "";
    }
  });

  usePolling(async () => {
    setNotices(await api.listNotices());
    return false;
  }, EVERY_MS);

  return {
    notices,
    hasNew: Boolean(
      notices &&
      (notices.invites.length > 0 || notices.comments.some(({ createdAt }) => createdAt > seenAt)),
    ),
    seenAt,
    markSeen: () => {
      const now = new Date().toISOString();
      setSeenAt(now);
      try {
        localStorage.setItem(SEEN_KEY, now);
      } catch {
        // They'll look new again next time.
      }
    },
  };
}
export type NoticesState = ReturnType<typeof useNotices>;

"use client";

import { useCallback, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { InviteView, TeamView } from "@/lib/team";
import { usePolling } from "@/lib/use-polling";

const TEAM_EVERY_MS = 4000;
const INVITES_EVERY_MS = 6000;

/** An open team, kept up to date as people are invited, join or leave. */
export function useTeam<T extends TeamView | null>(initial: T) {
  const [team, setTeam] = useState<T | TeamView>(initial);
  const key = useRef("");
  // Goes up with every change made here, so an answer from before it can't undo it.
  const changes = useRef(0);
  const id = team?.id;

  usePolling(
    async () => {
      if (!id) return false;
      const before = changes.current;
      const fresh = await api.freshTeam(id, key.current);
      if (before !== changes.current) return false;
      key.current = fresh.key;
      if (!fresh.team) return false;
      setTeam(fresh.team);
      return true;
    },
    TEAM_EVERY_MS,
    Boolean(id),
  );

  const change = useCallback((next: TeamView) => {
    changes.current++;
    setTeam(next);
  }, []);
  return [team, change] as const;
}

/** Invites waiting for the signed-in person, which show up as they're sent. */
export function useMyInvites(initial: InviteView[]) {
  const [invites, setInvites] = useState(initial);
  const changes = useRef(0);

  usePolling(async () => {
    const before = changes.current;
    const fresh = await api.listMyInvites();
    if (before !== changes.current || JSON.stringify(fresh) === JSON.stringify(invites)) {
      return false;
    }
    setInvites(fresh);
    return true;
  }, INVITES_EVERY_MS);

  /** Takes one away once it's been answered. */
  const forget = useCallback((teamId: string) => {
    changes.current++;
    setInvites((all) => all.filter((each) => each.teamId !== teamId));
  }, []);
  return [invites, forget] as const;
}

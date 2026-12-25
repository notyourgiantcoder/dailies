"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { addedReactions, mergeComments } from "@/lib/fresh";
import type { Reaction } from "@/lib/reactions";
import type { Comment } from "@/lib/recording";
import type { VideoAccess } from "@/lib/team";
import { usePolling } from "@/lib/use-polling";

const EVERY_MS = 3000;

/**
 * The comments, reactions and people of an open video, kept up to date while it's on screen:
 * what others add shows up within seconds, with no reload.
 */
export function useFresh(
  recordingId: string,
  {
    initialComments = [],
    initialReactions = [],
    onReactions,
    onEditable,
  }: {
    initialComments?: Comment[];
    initialReactions?: Reaction[];
    /** Reactions other people just made. */
    onReactions?: (added: Reaction[]) => void;
    /** Someone watching can edit it now, because they accepted an invite. */
    onEditable?: () => void;
  } = {},
) {
  const [comments, setComments] = useState(initialComments);
  const [reactions, setReactions] = useState(initialReactions);
  const [access, setAccess] = useState<VideoAccess | null>(null);
  const accessKey = useRef("");
  const isSaving = useRef(0);
  // Goes up with every change made here, so an answer from before it can't undo it.
  const changes = useRef(0);

  usePolling(async () => {
    const before = changes.current;
    const wasSaving = isSaving.current > 0;
    const fresh = await api.freshVideo(recordingId, {
      comments: comments.length,
      reactions: reactions.length,
      people: accessKey.current,
    });
    let hasNews = false;
    // Comments have ids, so they can be added whatever else happened meanwhile.
    if (fresh.comments) {
      const incoming = fresh.comments;
      hasNews = true;
      setComments((current) => mergeComments(current, incoming));
    }
    if (fresh.canEdit) onEditable?.();
    if (wasSaving || before !== changes.current) return hasNews;
    if (fresh.reactions) {
      hasNews = true;
      const added = addedReactions(reactions, fresh.reactions);
      setReactions(fresh.reactions);
      if (added.length > 0) onReactions?.(added);
    }
    if (fresh.access) {
      hasNews = true;
      setAccess(fresh.access);
    }
    accessKey.current = fresh.accessKey ?? "";
    return hasNews;
  }, EVERY_MS);

  return {
    comments,
    addComment: (comment: Comment) => setComments((current) => mergeComments(current, [comment])),
    reactions,
    /** Shows a reaction straight away, and takes it back off if it wasn't saved. */
    react: async (reaction: Reaction) => {
      changes.current++;
      isSaving.current++;
      setReactions((current) => [...current, reaction]);
      try {
        await api.react(recordingId, reaction);
      } catch {
        setReactions((current) => current.filter((each) => each !== reaction));
      } finally {
        changes.current++;
        isSaving.current--;
      }
    },
    /** Who can edit it. Null until loaded, or for people who can only watch. */
    access,
    setAccess: (next: VideoAccess) => {
      changes.current++;
      setAccess(next);
    },
  };
}

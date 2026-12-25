import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ScreenshotEditor } from "@/components/screenshot/screenshot-editor";
import { ScreenshotPage } from "@/components/screenshot/screenshot-page";
import { PrivatePage } from "@/components/watch/private-page";
import { WaitingPage } from "@/components/watch/waiting-page";
import { WatchPage } from "@/components/watch/watch-page";
import { imagePath } from "@/lib/api";
import { viewerSettingsOf } from "@/lib/recording";
import { hasAgentKeys } from "@/server/agent-keys";
import { listReactions } from "@/server/reactions";
import { getOwnerId } from "@/server/owner";
import { authorOf, getRecording, isLocked, listComments } from "@/server/recordings";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ studio?: string; shared?: string }>;
};

const loadRecording = cache(getRecording);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const found = await loadRecording(id);
  // Anyone with the link can watch, but search engines shouldn't list it.
  const robots = { index: false };
  if (!found) return { title: (await isLocked(id)) ? "Private" : "Not found", robots };

  const { title, kind, posterVersion } = found.recording;
  const description =
    found.recording.description?.slice(0, 200) ||
    (kind === "screenshot" ? "A screenshot on Blimp" : "Watch it on Blimp");
  const url = posterVersion && imagePath(id, "poster", posterVersion);
  const images = url ? [{ url, width: 1200, height: 675, alt: title }] : [];
  return {
    title,
    description,
    robots,
    openGraph: { title, description, siteName: "Blimp", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const found = await loadRecording(id);
  if (!found) {
    if (!(await isLocked(id))) notFound();
    return <PrivatePage id={id} isSignedIn={Boolean(await getOwnerId())} />;
  }

  const { recording, isOwner, canEdit, teamName } = found;
  if (recording.status !== "ready") return <WaitingPage />;
  if (recording.kind === "screenshot") {
    // Nothing to watch, so its owner goes back to editing.
    return isOwner ? (
      <ScreenshotEditor recording={recording} />
    ) : (
      <ScreenshotPage recording={recording} />
    );
  }
  // What the owner turned off for viewers isn't sent to them at all.
  const viewer = viewerSettingsOf(recording);
  const [query, comments, reactions, author, hasAgents] = await Promise.all([
    searchParams,
    canEdit || viewer.comments ? listComments(id) : [],
    canEdit || viewer.reactions ? listReactions(id) : [],
    authorOf(id),
    canEdit && hasAgentKeys(),
  ]);
  return (
    <WatchPage
      recording={recording}
      initialComments={comments}
      initialReactions={reactions}
      author={author}
      isOwner={isOwner}
      canEdit={canEdit}
      teamName={teamName}
      hasAgents={hasAgents}
      startInStudio={query.studio !== undefined}
      justShared={
        isOwner && query.shared !== undefined ? { copied: query.shared === "copied" } : null
      }
    />
  );
}

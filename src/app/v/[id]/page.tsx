import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ScreenshotEditor } from "@/components/screenshot/screenshot-editor";
import { ScreenshotPage } from "@/components/screenshot/screenshot-page";
import { WaitingPage } from "@/components/watch/waiting-page";
import { WatchPage } from "@/components/watch/watch-page";
import { getRecording, listComments } from "@/server/recordings";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ studio?: string; shared?: string }>;
};

const loadRecording = cache(getRecording);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await loadRecording((await params).id);
  // Anyone with the link can watch, but search engines shouldn't list it.
  return { title: found?.recording.title ?? "Not found", robots: { index: false } };
}

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const found = await loadRecording(id);
  if (!found) notFound();

  const { recording, isOwner } = found;
  if (recording.status !== "ready") return <WaitingPage />;
  if (recording.kind === "screenshot") {
    // Nothing to watch, so its owner goes back to editing.
    return isOwner ? (
      <ScreenshotEditor recording={recording} />
    ) : (
      <ScreenshotPage recording={recording} />
    );
  }
  const query = await searchParams;
  return (
    <WatchPage
      recording={recording}
      initialComments={await listComments(id)}
      isOwner={isOwner}
      startInStudio={query.studio !== undefined}
      justShared={
        isOwner && query.shared !== undefined ? { copied: query.shared === "copied" } : null
      }
    />
  );
}

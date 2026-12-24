import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedPlayer } from "@/components/watch/embed-player";
import { getRecording, listComments } from "@/server/recordings";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { robots: { index: false } };

/** The player alone, for other sites to put in an iframe. */
export default async function Page({ params }: Props) {
  const { id } = await params;
  const found = await getRecording(id);
  if (!found || found.recording.kind !== "video" || found.recording.status !== "ready") {
    notFound();
  }
  return <EmbedPlayer recording={found.recording} comments={await listComments(id)} />;
}

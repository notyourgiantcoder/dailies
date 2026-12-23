import type { Metadata } from "next";
import { RecorderPage } from "@/components/recorder/recorder-page";
import { canSaveRecordings } from "@/server/config";

export const metadata: Metadata = { title: "Record" };

type Props = { searchParams: Promise<{ screenshot?: string }> };

export default async function Page({ searchParams }: Props) {
  const { screenshot } = await searchParams;
  return (
    <RecorderPage canSave={canSaveRecordings} startWithScreenshot={screenshot !== undefined} />
  );
}

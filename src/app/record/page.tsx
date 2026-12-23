import type { Metadata } from "next";
import { RecorderPage } from "@/components/recorder/recorder-page";
import { canSaveRecordings } from "@/server/config";

export const metadata: Metadata = { title: "Record" };

export default function Page() {
  return <RecorderPage canSave={canSaveRecordings} />;
}

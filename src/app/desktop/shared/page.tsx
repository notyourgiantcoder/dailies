import { notFound } from "next/navigation";
import { DesktopPage } from "@/components/desktop/desktop-page";

type Props = { searchParams: Promise<{ id?: string }> };

export default async function Page({ searchParams }: Props) {
  const { id } = await searchParams;
  if (!id || !/^[\w-]{12}$/.test(id)) notFound();
  return <DesktopPage view={{ kind: "shared", recordingId: id }} />;
}

import { DesktopPage } from "@/components/desktop/desktop-page";

type Props = { searchParams: Promise<{ device?: string }> };

export default async function Page({ searchParams }: Props) {
  const { device } = await searchParams;
  const deviceId = device && device !== "default" ? device.slice(0, 200) : undefined;
  return <DesktopPage view={{ kind: "camera", deviceId }} />;
}

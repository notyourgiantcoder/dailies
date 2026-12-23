import { DesktopPage } from "@/components/desktop/desktop-page";

type Props = { searchParams: Promise<{ style?: string }> };

export default async function Page({ searchParams }: Props) {
  const { style } = await searchParams;
  return <DesktopPage view={{ kind: "controls", style: style === "notch" ? "notch" : "bar" }} />;
}

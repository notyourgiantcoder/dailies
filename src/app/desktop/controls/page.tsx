import { DesktopPage } from "@/components/desktop/desktop-page";

type Props = { searchParams: Promise<{ style?: string }> };

export default async function Page({ searchParams }: Props) {
  const { style } = await searchParams;
  const known = style === "edge" || style === "notch" ? style : "bar";
  return <DesktopPage view={{ kind: "controls", style: known }} />;
}

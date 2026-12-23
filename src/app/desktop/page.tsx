import { DesktopPage } from "@/components/desktop/desktop-page";
import { isAiOn } from "@/server/ai";

export default function Page() {
  return <DesktopPage view={{ kind: "launcher", hasAi: isAiOn }} />;
}

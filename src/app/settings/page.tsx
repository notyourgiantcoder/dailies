import { redirect } from "next/navigation";

/** Older links, and copies of the desktop app up to 0.1.3, open Settings to reach storage. */
export default function Page() {
  redirect("/settings/storage");
}

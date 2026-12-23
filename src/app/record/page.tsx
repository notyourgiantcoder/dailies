import { redirect } from "next/navigation";

/** Recording moved to the desktop app. Old links land on its download. */
export default function Page() {
  redirect("/#desktop");
}

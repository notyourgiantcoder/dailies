import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Room } from "@/components/ui/room";

export const metadata: Metadata = { title: "Create your account" };

export default function Page() {
  return (
    <Room showAccount={false}>
      <main className="grid flex-1 place-items-center px-4 pb-16">
        <SignUp />
      </main>
    </Room>
  );
}

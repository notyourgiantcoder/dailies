import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { AccountState } from "@/lib/storage";
import { getAccount, toPublicAccount } from "@/server/accounts";
import { freeVideosOn } from "@/server/config";
import { hasGoogle } from "@/server/google";
import { route } from "@/server/http";
import { claimLegacyRecordings } from "@/server/owner";

/** Who is signed in and where their videos go. The desktop launcher asks this on open. */
export const GET = route(async () => {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({
      signedIn: false,
      user: null,
      storage: null,
      canUseDrive: hasGoogle,
      canRecordFree: freeVideosOn,
    } satisfies AccountState);
  }
  await claimLegacyRecordings(user.id);
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  return NextResponse.json({
    signedIn: true,
    user: { name: user.fullName ?? user.firstName ?? email, email, imageUrl: user.imageUrl },
    ...toPublicAccount(await getAccount(user.id)),
    canRecordFree: freeVideosOn,
  } satisfies AccountState);
});

import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Reads the Clerk session on every request. Pages and routes decide for themselves what
 * needs signing in: anyone with a link can still watch and comment.
 */
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

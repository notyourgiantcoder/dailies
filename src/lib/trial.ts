/**
 * Free recordings: anyone signed in can record in the browser before connecting storage. Those
 * videos sit in Blimp's own space for a while, and move to the person's own storage as soon as
 * they connect it. Blimp's space is small, so each free video is short and there are few.
 */
export const TRIAL = {
  /** How long a free video is kept. */
  days: 7,
  maxMs: 5 * 60 * 1000,
  /** Free videos one person can have at once. */
  maxVideos: 3,
  /** Free screenshots one person can have at once, taken in the app. They're small. */
  maxScreenshots: 20,
  /** Parts of 5 MB per track: five minutes at the standard quality is about 23, so room to spare. */
  maxParts: 40,
} as const;

export const trialExpiry = (from = new Date()) =>
  new Date(from.getTime() + TRIAL.days * 24 * 60 * 60 * 1000).toISOString();

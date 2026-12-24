import { z } from "zod";

/** What someone types to connect an S3-compatible bucket. */
export const s3SettingsSchema = z.object({
  endpoint: z.string().trim().max(300),
  region: z.string().trim().max(60),
  bucket: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/,
      "Bucket names are 3 to 63 lowercase letters, numbers, dots and dashes.",
    ),
  accessKeyId: z.string().trim().min(8, "That access key is too short.").max(200),
  secretAccessKey: z.string().trim().min(8, "That secret key is too short.").max(400),
});
export type S3SettingsInput = z.infer<typeof s3SettingsSchema>;

export type StorageKind = "s3" | "drive";
export type AccountState = {
  signedIn: boolean;
  user: { name: string; email: string; imageUrl: string } | null;
  storage: { id: string; kind: StorageKind; label: string } | null;
  canUseDrive: boolean;
  /** Whether videos can be recorded before storage is connected. Missing means yes. */
  canRecordFree?: boolean;
};

import "server-only";
import path from "node:path";

const read = (name: string) => process.env[name]?.trim() || undefined;

function readR2() {
  const accountId = read("R2_ACCOUNT_ID");
  const accessKeyId = read("R2_ACCESS_KEY_ID");
  const secretAccessKey = read("R2_SECRET_ACCESS_KEY");
  const bucket = read("R2_BUCKET");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function readSupabase() {
  const url = read("SUPABASE_URL");
  const secretKey = read("SUPABASE_SECRET_KEY");
  return url && secretKey ? { url, secretKey } : null;
}

export const r2Config = readR2();
export const supabaseConfig = readSupabase();

/** Where recordings go when no cloud keys are set. */
export const localDataDir = path.join(process.cwd(), ".data");

/** Vercel's disk is wiped between requests, so fail loudly instead of losing videos. */
export function assertLocalAllowed(missing: string) {
  if (process.env.VERCEL) {
    throw new Error(`${missing} is not configured. See .env.example.`);
  }
}

/** Whether a recording made here would actually be kept. */
export const canSaveRecordings = !process.env.VERCEL || Boolean(r2Config && supabaseConfig);

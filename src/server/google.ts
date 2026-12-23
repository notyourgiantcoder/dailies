import "server-only";
import { HttpError } from "./http";

/**
 * Connecting Google Drive needs an OAuth client from Google Cloud, made once by whoever runs
 * this site. `drive.file` only lets Blimp see the files it made, so Google treats it as a
 * light permission.
 */
export const google = {
  clientId: process.env.GOOGLE_CLIENT_ID?.trim() || undefined,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || undefined,
};
export const hasGoogle = Boolean(google.clientId && google.clientSecret);

const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/drive.file"];

export function consentUrl(state: string, redirectUri: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: google.clientId ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    // Offline and consent, so Google hands over a token that keeps working.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  return url.href;
}

async function tokenRequest(body: Record<string, string>) {
  if (!hasGoogle) throw new HttpError(503, "Google Drive isn't set up on this site yet.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: google.clientId!,
      client_secret: google.clientSecret!,
      ...body,
    }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const lost = json.error === "invalid_grant";
    throw new HttpError(
      lost ? 409 : 502,
      lost
        ? "Blimp lost access to Google Drive. Connect it again in Settings."
        : "Google didn't answer properly. Try again.",
    );
  }
  return json as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    id_token?: string;
    scope?: string;
  };
}

export async function exchangeCode(code: string, redirectUri: string) {
  const tokens = await tokenRequest({
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  if (!tokens.refresh_token) throw new HttpError(502, "Google didn't give Blimp lasting access.");
  if (!tokens.scope?.includes("drive.file")) {
    throw new HttpError(400, "Tick the box that lets Blimp save to your Drive, then try again.");
  }
  // Straight from Google over TLS, so the payload can be read without checking its signature.
  const claims = tokens.id_token
    ? JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString("utf8"))
    : {};
  return {
    refreshToken: tokens.refresh_token,
    accessToken: tokens.access_token,
    email: typeof claims.email === "string" ? (claims.email as string) : "Google Drive",
  };
}

const cached = new Map<string, { token: string; until: number }>();

/** Access tokens last an hour. One is kept per refresh token until shortly before then. */
export async function accessToken(refreshToken: string) {
  const hit = cached.get(refreshToken);
  if (hit && hit.until > Date.now()) return hit.token;
  const { access_token, expires_in } = await tokenRequest({
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  cached.set(refreshToken, { token: access_token, until: Date.now() + (expires_in - 120) * 1000 });
  return access_token;
}

export async function revoke(refreshToken: string) {
  cached.delete(refreshToken);
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`, {
    method: "POST",
  }).catch(() => undefined);
}

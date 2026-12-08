import "server-only";
import { appUrl } from "@/lib/env";

export type MailProvider = "google" | "microsoft";
export const isProvider = (p: string): p is MailProvider => p === "google" || p === "microsoft";

type Cfg = { label: string; clientId?: string; clientSecret?: string; authUrl: string; tokenUrl: string; scope: string; extra: Record<string, string> };

export function providerConfig(p: MailProvider): Cfg {
  if (p === "google") return {
    label: "Gmail", clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth", tokenUrl: "https://oauth2.googleapis.com/token",
    // gmail.readonly is only used to ask "did this contact reply?" (existence check, no message content is fetched). It is a
    // restricted scope: fine for an Internal app, but an External app needs Google's security assessment before launch.
    scope: "openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly", extra: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
  };
  const tenant = process.env.MICROSOFT_TENANT_ID || "common";
  return {
    label: "Microsoft 365 / Outlook", clientId: process.env.MICROSOFT_CLIENT_ID, clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
    authUrl: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`, tokenUrl: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
    scope: "openid email offline_access User.Read Mail.Send Mail.Read", extra: { prompt: "select_account" },
  };
}
export const configured = (p: MailProvider) => { const c = providerConfig(p); return !!(c.clientId && c.clientSecret); };
export const redirectUri = (p: MailProvider) => `${appUrl()}/api/mailbox/${p}/callback`;

type Tokens = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string; scope?: string };
/** Did the user grant read access (reply detection)? Providers may let them untick individual permissions. */
export const grantedRead = (scope?: string) => /gmail\.readonly|Mail\.Read(?!Write)/i.test(scope ?? "");

async function tokenRequest(p: MailProvider, params: Record<string, string>): Promise<Tokens> {
  const c = providerConfig(p);
  const res = await fetch(c.tokenUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: c.clientId!, client_secret: c.clientSecret!, ...params }) });
  const j = (await res.json().catch(() => ({}))) as Tokens & { error?: string; error_description?: string };
  if (!res.ok || !j.access_token) throw new Error(j.error_description || j.error || `Token endpoint error ${res.status}`);
  return j;
}
export const exchangeCode = (p: MailProvider, code: string) => tokenRequest(p, { grant_type: "authorization_code", code, redirect_uri: redirectUri(p) });
export const refreshTokens = (p: MailProvider, refreshToken: string) => tokenRequest(p, { grant_type: "refresh_token", refresh_token: refreshToken });

/** The id_token arrives straight from the token endpoint over TLS, so decoding without re-verifying the signature is safe here. */
export function emailFromIdToken(idToken?: string) {
  if (!idToken) return null;
  try {
    const c = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8")) as { email?: string; preferred_username?: string };
    return (c.email || c.preferred_username || "").toLowerCase() || null;
  } catch { return null; }
}

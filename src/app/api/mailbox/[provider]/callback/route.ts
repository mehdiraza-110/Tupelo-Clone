import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema as s } from "@/db";
import { getUser } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { appUrl } from "@/lib/env";
import { emailFromIdToken, exchangeCode, grantedRead, isProvider } from "@/lib/mailbox/providers";

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const done = (q: string) => { const r = NextResponse.redirect(`${appUrl()}/settings/user/email?${q}`); r.cookies.delete({ name: "mb_state", path: "/api/mailbox" }); return r; };
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", appUrl()));
  if (!isProvider(provider)) return new NextResponse("Not found", { status: 404 });
  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return done("mailbox_error=denied");
  const code = sp.get("code"), state = sp.get("state");
  if (!code || !state || req.cookies.get("mb_state")?.value !== `${provider}.${state}`) return done("mailbox_error=state");
  try {
    const t = await exchangeCode(provider, code);
    const email = emailFromIdToken(t.id_token);
    if (!email) return done("mailbox_error=no_email");
    if (!t.refresh_token) return done("mailbox_error=no_refresh");
    const row = { orgId: user.orgId, userId: user.id, provider, email, accessToken: encrypt(t.access_token), refreshToken: encrypt(t.refresh_token), expiresAt: new Date(Date.now() + t.expires_in * 1000), status: "active" as const, canRead: grantedRead(t.scope), lastError: null };
    const db = await getDb();
    await db.insert(s.mailboxes).values(row).onConflictDoUpdate({ target: s.mailboxes.userId, set: row });
    return done("mailbox_connected=1");
  } catch (e) {
    console.warn("[mailbox] connect failed:", e instanceof Error ? e.message : e);
    return done("mailbox_error=exchange");
  }
}

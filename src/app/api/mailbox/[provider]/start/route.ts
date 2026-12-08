import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { configured, isProvider, providerConfig, redirectUri } from "@/lib/mailbox/providers";

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", appUrl()));
  const back = (q: string) => NextResponse.redirect(`${appUrl()}/settings/user/email?${q}`);
  if (!isProvider(provider)) return new NextResponse("Not found", { status: 404 });
  if (!configured(provider)) return back("mailbox_error=not_configured");
  const c = providerConfig(provider);
  const state = randomBytes(24).toString("base64url");
  const url = new URL(c.authUrl);
  url.search = new URLSearchParams({ client_id: c.clientId!, redirect_uri: redirectUri(provider), response_type: "code", scope: c.scope, state, login_hint: user.email, ...c.extra }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("mb_state", `${provider}.${state}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/mailbox", maxAge: 600 });
  void req;
  return res;
}

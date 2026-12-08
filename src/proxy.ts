import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic gate only: it checks that a session cookie exists, nothing more. The real validation
 * (token in DB, not expired, org scoping) happens in the Data Access Layer (src/lib/auth.ts).
 * Public surfaces (marketing site, /login, buyer links, webhooks) are excluded via the matcher.
 *
 * MARKETING_HOSTS (comma-separated, e.g. "www.example.com,example.com"): when set, "/" is the marketing site
 * only on those hosts. Any other host (a white-label client's domain) goes straight to /login, so the
 * client's customers never see the product's marketing page, not even for a moment.
 */
const marketingHosts = () => (process.env.MARKETING_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/") {
    const allowed = marketingHosts();
    const host = (req.headers.get("host") ?? "").toLowerCase();
    if (allowed.length && !allowed.includes(host)) return NextResponse.redirect(new URL("/login", req.url));
    return NextResponse.next();
  }
  const hasSession = req.cookies.has("session");
  if (pathname === "/login") return hasSession ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
  if (!hasSession) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  // "/" is matched so the host rule above can run; every other public path is excluded here.
  matcher: ["/", "/((?!api|sign|dr|f/|unsubscribe|brokers|buyers|sellers|marketplace|blog|l/|media|sales|terms-of-service|privacy-policy|sitemap|robots|_next/static|_next/image|brand|logos|marketing|favicon.ico).+)"],
};

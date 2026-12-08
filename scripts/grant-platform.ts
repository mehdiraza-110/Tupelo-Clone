/*
 * Grant or revoke platform-admin (marketing blog + sales leads) for an existing user.
 *   npm run platform:grant -- --email you@company.com [--revoke]
 */
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

const a = process.argv.slice(2);
const email = a[a.indexOf("--email") + 1]?.toLowerCase();
if (!email || email.startsWith("--")) { console.error("Usage: npm run platform:grant -- --email you@company.com [--revoke]"); process.exit(2); }

async function main() {
  const db = await getDb();
  const rows = await db.update(s.users).set({ platformAdmin: !a.includes("--revoke") }).where(eq(s.users.email, email)).returning({ email: s.users.email, p: s.users.platformAdmin });
  if (!rows.length) { console.error("No user with that email."); process.exit(1); }
  console.log(`${rows[0].email}: platform admin = ${rows[0].p}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });

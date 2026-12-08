/*
 * Create a white-label client org.
 *   npm run tenant:create -- --name "Acme Brokers" --slug acme --admin-email owner@acme.com --admin-name "Alex Owner" \
 *       [--domain crm.acme.com] [--primary "#0b5fff"] [--accent "#ff7a00"]
 * Prints a one-time admin password. The logo is uploaded by the admin under Settings > Branding.
 */
import { createTenant } from "@/lib/tenant";

const args = Object.fromEntries(process.argv.slice(2).reduce<string[][]>((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] ?? ""]] : acc), []));
const need = (k: string) => { if (!args[k]) { console.error(`Missing --${k}`); process.exit(2); } return args[k]; };

async function main() {
  const r = await createTenant({ name: need("name"), slug: need("slug"), adminEmail: need("admin-email"), adminName: args["admin-name"], domain: args.domain, primary: args.primary, accent: args.accent });
  if (!r.ok) { console.error(r.error); process.exit(1); }
  console.log(`Created org "${args.name}" (${r.orgId})${args.domain ? ` on ${args.domain}` : ""}`);
  console.log(`Admin: ${r.adminEmail}\nOne-time password: ${r.tempPassword}\nInbound webhook key: ${r.inboundKey}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });

"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { getStages } from "@/lib/queries";
import { fail, ok } from "./guard";

const MAX_BYTES = 2_000_000, MAX_ROWS = 5000;
export type ImportReport = { created: number; skipped: number; errors: string[] };

/** Maps header names ("First Name", "first_name", "firstname") to canonical keys. */
const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
function table(csv: string, aliases: Record<string, string[]>, required: string[]) {
  if (csv.length > MAX_BYTES) return { error: "That file is too large (2 MB max)." } as const;
  const rows = parseCsv(csv);
  if (rows.length < 2) return { error: "The file needs a header row and at least one data row." } as const;
  if (rows.length - 1 > MAX_ROWS) return { error: `Too many rows (${MAX_ROWS} max per import).` } as const;
  const idx: Record<string, number> = {};
  rows[0].forEach((h, i) => { for (const [k, al] of Object.entries(aliases)) if (idx[k] === undefined && al.includes(norm(h))) idx[k] = i; });
  const missing = required.filter((k) => idx[k] === undefined);
  if (missing.length) return { error: `Missing column: ${missing.join(", ")}. Use the template's header row.` } as const;
  const get = (r: string[], k: string) => (idx[k] === undefined ? "" : (r[idx[k]] ?? "").trim());
  return { rows: rows.slice(1), get } as const;
}
const num = (v: string) => { const n = Number(v.replace(/[$,\s]/g, "")); return Number.isFinite(n) && n >= 0 ? n : NaN; };

export async function importContacts(csv: string) {
  const user = await requireAdmin();
  const t = table(csv, { first: ["firstname", "first"], last: ["lastname", "last"], email: ["email", "emailaddress"], phone: ["phone", "phonenumber"], type: ["type", "contacttype"] }, ["first", "email"]);
  if ("error" in t) return fail(t.error ?? "Invalid file");
  const db = await getDb();
  const custom = (await db.select({ n: s.contactTypes.name }).from(s.contactTypes).where(eq(s.contactTypes.orgId, user.orgId))).map((x) => x.n);
  const types = ["Buyer", "Seller", "Referrer", ...custom];
  const rep: ImportReport = { created: 0, skipped: 0, errors: [] };
  const seen = new Set<string>();
  const batch: (typeof s.contacts.$inferInsert)[] = [];
  t.rows.forEach((r, i) => {
    const line = i + 2, email = t.get(r, "email").toLowerCase(), first = t.get(r, "first");
    if (!first) { rep.errors.push(`Line ${line}: first name is required`); return; }
    if (!z.string().email().safeParse(email).success) { rep.errors.push(`Line ${line}: "${email}" is not a valid email`); return; }
    if (seen.has(email)) { rep.skipped++; return; }
    seen.add(email);
    const type = types.find((x) => x.toLowerCase() === t.get(r, "type").toLowerCase()) ?? "Buyer";
    batch.push({ orgId: user.orgId, firstName: first.slice(0, 100), lastName: t.get(r, "last").slice(0, 100), email, phone: t.get(r, "phone").slice(0, 40), type });
  });
  const emails = batch.map((b) => b.email!);
  const existing = new Set<string>();
  for (let i = 0; i < emails.length; i += 500) {
    (await db.select({ e: s.contacts.email }).from(s.contacts).where(and(eq(s.contacts.orgId, user.orgId), inArray(s.contacts.email, emails.slice(i, i + 500))))).forEach((x) => x.e && existing.add(x.e));
  }
  const fresh = batch.filter((b) => !existing.has(b.email!));
  rep.skipped += batch.length - fresh.length;
  for (let i = 0; i < fresh.length; i += 500) await db.insert(s.contacts).values(fresh.slice(i, i + 500)).onConflictDoNothing();
  rep.created = fresh.length;
  rep.errors = rep.errors.slice(0, 10);
  return ok(rep);
}

export async function importCompanies(csv: string) {
  const user = await requireAdmin();
  const t = table(csv, { name: ["name", "company", "companyname"], city: ["city"], industry: ["industry"], source: ["leadsource", "source"], asking: ["askingprice", "asking"], revenue: ["revenue"], cashFlow: ["cashflow", "sde"], ebitda: ["ebitda"] }, ["name"]);
  if ("error" in t) return fail(t.error ?? "Invalid file");
  const stage = (await getStages(user.orgId)).companies[0];
  if (!stage) return fail("Add a company pipeline stage in Settings > Pipelines first.");
  const db = await getDb();
  const have = new Set((await db.select({ n: s.companies.name }).from(s.companies).where(eq(s.companies.orgId, user.orgId))).map((x) => x.n.toLowerCase()));
  const rep: ImportReport = { created: 0, skipped: 0, errors: [] };
  const batch: (typeof s.companies.$inferInsert)[] = [];
  t.rows.forEach((r, i) => {
    const line = i + 2, name = t.get(r, "name");
    if (!name) { rep.errors.push(`Line ${line}: name is required`); return; }
    if (have.has(name.toLowerCase())) { rep.skipped++; return; }
    const money = {} as Record<"asking" | "revenue" | "cashFlow" | "ebitda", number>;
    for (const k of ["asking", "revenue", "cashFlow", "ebitda"] as const) {
      const v = t.get(r, k); const n = v === "" ? 0 : num(v);
      if (Number.isNaN(n)) { rep.errors.push(`Line ${line}: ${k} "${v}" is not a number`); return; }
      money[k] = n;
    }
    have.add(name.toLowerCase());
    batch.push({ orgId: user.orgId, brokerId: user.id, name: name.slice(0, 160), stage, city: t.get(r, "city").slice(0, 100), industry: t.get(r, "industry").slice(0, 100), leadSource: t.get(r, "source").slice(0, 100), ...money });
  });
  for (let i = 0; i < batch.length; i += 500) await db.insert(s.companies).values(batch.slice(i, i + 500));
  rep.created = batch.length;
  rep.errors = rep.errors.slice(0, 10);
  return ok(rep);
}

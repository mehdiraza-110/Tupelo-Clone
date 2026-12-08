import "server-only";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/**
 * DATABASE_URL set  -> real Postgres (production, staging).
 * DATABASE_URL unset -> embedded Postgres (PGlite) persisted in ./.data/pglite, zero setup for local dev.
 * Same schema and migrations for both.
 */
type Db = ReturnType<typeof drizzlePg<typeof schema>>;
const g = globalThis as unknown as { __db?: Promise<Db> };

async function init(): Promise<Db> {
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  if (process.env.DATABASE_URL) {
    const db = drizzlePg(new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX ?? 5), ...(process.env.DATABASE_SSL === "1" ? { ssl: { rejectUnauthorized: true } } : {}) }), { schema });
    await migratePg(db, { migrationsFolder });
    return db;
  }
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder });
  return db as unknown as Db;
}

/** Cached across HMR reloads; PGlite allows only one open handle per directory. */
export const getDb = () => {
  if (!g.__db) {
    g.__db = init().catch((e) => {
      g.__db = undefined; // don't cache a failed init, or every later request fails too
      throw e;
    });
  }
  return g.__db;
};
export { schema };

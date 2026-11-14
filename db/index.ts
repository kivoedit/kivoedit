import { sql as dsql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { drizzle, type PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  // Reuse one connection pool across Next.js dev hot reloads.
  var __voltSql: ReturnType<typeof postgres> | undefined;
}

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    // `next build` imports server modules without a database. postgres.js connects lazily, so this placeholder
    // only fails if a query actually runs; production start-up (lib/env-check.ts) refuses to boot without DATABASE_URL.
    return postgres("postgres://missing-database-url@127.0.0.1:1/none", { max: 1, connect_timeout: 2 });
  }
  return postgres(url, { max: Number(process.env.DB_POOL_SIZE ?? 10), prepare: false });
}

export const sql = globalThis.__voltSql ?? connect();
if (process.env.NODE_ENV !== "production") globalThis.__voltSql = sql;

export const db = drizzle(sql, { schema });
export { schema };

/** The connection pool or an open transaction — functions that take one can run inside withUserLock. */
export type Exec = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;

/**
 * Run fn in a transaction holding a per-user lock, so checks like "has quota left?" and the matching charge
 * can't interleave with a second request from the same user (double-spend). The lock is released on commit/rollback.
 */
export function withUserLock<T>(userId: string, fn: (tx: Exec) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(dsql`select pg_advisory_xact_lock(hashtext(${"volt:user:" + userId}))`);
    return fn(tx);
  });
}

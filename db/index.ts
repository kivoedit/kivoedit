import { sql as dsql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { drizzle, type PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  // Reuse one connection pool across Next.js dev hot reloads.
  var __voltSql: ReturnType<typeof postgres> | undefined;
}

const ms = (key: string, fallback: number) => {
  const n = Number(process.env[key]);
  return Number.isFinite(n) && n >= 0 && process.env[key] !== "" && process.env[key] !== undefined ? Math.round(n) : fallback;
};

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    // `next build` imports server modules without a database. postgres.js connects lazily, so this placeholder
    // only fails if a query actually runs; production start-up (lib/env-check.ts) refuses to boot without DATABASE_URL.
    return postgres("postgres://missing-database-url@127.0.0.1:1/none", { max: 1, connect_timeout: 2 });
  }
  return postgres(url, {
    max: Number(process.env.DB_POOL_SIZE ?? 10),
    prepare: false,
    // Server-side limits, so one stuck query or transaction can't hold a pooled connection forever: a statement is
    // cancelled after 30 s, a lock wait (row locks and the per-user advisory lock alike) after 10 s, and a session left
    // idle inside a transaction is closed after 60 s, which ends the transaction and frees its locks.
    connection: {
      statement_timeout: ms("DB_STATEMENT_TIMEOUT_MS", 30_000),
      lock_timeout: ms("DB_LOCK_TIMEOUT_MS", 10_000),
      idle_in_transaction_session_timeout: ms("DB_IDLE_TX_TIMEOUT_MS", 60_000),
    },
  });
}

export const sql = globalThis.__voltSql ?? connect();
if (process.env.NODE_ENV !== "production") globalThis.__voltSql = sql;

export const db = drizzle(sql, { schema });
export { schema };

/** The connection pool or an open transaction — functions that take one can run inside withUserLock. */
export type Exec = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;

/** Take the per-user lock inside a transaction that is already open (released when it commits or rolls back). */
export async function lockUser(tx: Exec, userId: string): Promise<void> {
  await tx.execute(dsql`select pg_advisory_xact_lock(hashtext(${"volt:user:" + userId}))`);
}

/**
 * Run fn in a transaction holding a per-user lock, so checks like "has quota left?" and the matching charge
 * can't interleave with a second request from the same user (double-spend). The lock is released on commit/rollback.
 *
 * Every query inside fn must go through `tx`, never `db`: a pool query would need a second connection while this one
 * is held, and with enough concurrent requests every connection is held by a transaction waiting for one more, so the
 * pool deadlocks. Network calls (storage, AI, payments) belong before or after the lock, not inside it.
 */
export function withUserLock<T>(userId: string, fn: (tx: Exec) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    return fn(tx);
  });
}

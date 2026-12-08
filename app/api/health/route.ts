import { sql } from "@/db";

/**
 * GET /api/health — for Docker, the uptime monitor and you.
 *
 *   200  the database answers (all Docker's web healthcheck needs)
 *   503  the database is down; with ?strict=1 also when no worker has sent a heartbeat for 2 minutes or a job has been
 *        queued for 15 minutes (point the external uptime monitor here, so it pages when edits stop moving)
 *
 * The body says how old the newest worker heartbeat and the oldest queued job are.
 */
export const dynamic = "force-dynamic";

const WORKER_STALE_SEC = 120;
const QUEUE_STALE_SEC = 15 * 60;

export async function GET(req: Request) {
  const strict = new URL(req.url).searchParams.get("strict") === "1";
  const headers = { "Cache-Control": "no-store" };
  try {
    await sql`select 1`;
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503, headers });
  }
  try {
    const [row] = await sql<Array<{ beat: Date | null; free: string | null; oldest: Date | null; queued: number; running: number }>>`
      select (select max(seen_at) from worker_heartbeats) as beat,
             (select disk_free_bytes from worker_heartbeats order by seen_at desc limit 1) as free,
             (select min(created_at) from jobs where status = 'queued') as oldest,
             (select count(*)::int from jobs where status = 'queued') as queued,
             (select count(*)::int from jobs where status = 'running') as running`;
    const now = Date.now();
    const age = (d: Date | null) => (d ? Math.max(0, Math.round((now - new Date(d).getTime()) / 1000)) : null);
    const heartbeatAgeSec = age(row?.beat ?? null);
    const oldestQueuedSec = age(row?.oldest ?? null);
    const worker = {
      ok: heartbeatAgeSec !== null && heartbeatAgeSec < WORKER_STALE_SEC,
      heartbeatAgeSec,
      diskFreeGb: row?.free ? Math.round((Number(row.free) / 1024 ** 3) * 10) / 10 : null,
    };
    const queue = { ok: oldestQueuedSec === null || oldestQueuedSec < QUEUE_STALE_SEC, queued: row?.queued ?? 0, running: row?.running ?? 0, oldestQueuedSec };
    const ok = !strict || (worker.ok && queue.ok);
    return Response.json({ ok, db: "up", worker, queue }, { status: ok ? 200 : 503, headers });
  } catch {
    // The database answers but the stats don't (e.g. migrations not applied yet).
    return Response.json({ ok: !strict, db: "up", worker: null, queue: null }, { status: strict ? 503 : 200, headers });
  }
}

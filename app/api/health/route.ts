import { sql } from "@/db";

/** GET /api/health — liveness + database check for the load balancer / Docker healthcheck. */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await sql`select 1`;
    return Response.json({ ok: true, db: "up" });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}

/**
 * Sends one test event to Sentry with the app's own settings (lib/sentry.ts), to check SENTRY_DSN end to end.
 *   On the server:  docker compose -f compose.prod.yml --env-file .env.production exec worker npx tsx scripts/sentry-test.ts
 *   Locally:        npx tsx scripts/sentry-test.ts   (with SENTRY_DSN in .env)
 */
import "../worker/env";
import * as Sentry from "@sentry/node";
import { startSentry } from "@/lib/sentry";

if (!startSentry(Sentry, "worker")) {
  console.error("SENTRY_DSN is not set: nothing to test.");
  process.exit(1);
}
const id = Sentry.captureMessage(`KivoEdit Sentry test from ${process.env.VOLT_SERVICE || "a script"} (${new Date().toISOString()})`, "info");
const sent = await Sentry.flush(10_000);
console.log(sent ? `Sent test event ${id}. It shows in Sentry → Issues within a minute.` : "Couldn't reach Sentry within 10 s: check SENTRY_DSN and that the server can make HTTPS requests.");
process.exit(sent ? 0 : 1);

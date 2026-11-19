/**
 * Checks every integration with a live, read-only call using the keys in .env.
 *   npm run check
 * On a server: docker compose -f compose.prod.yml exec web npm run check
 */
import { loadEnv } from "../engine/config";
import { runSetupChecks, type CheckStatus } from "../lib/setup-checks";

loadEnv();
const ICON: Record<CheckStatus, string> = { ok: "✔", warn: "!", missing: "·", error: "✘" };

const results = await runSetupChecks({ probe: true });
const width = Math.max(...results.map((r) => r.name.length));
console.log("\nVolt setup check\n");
for (const need of ["launch", "optional"] as const) {
  console.log(need === "launch" ? "Needed to launch" : "\nOptional");
  for (const r of results.filter((x) => x.need === need)) {
    console.log(`  ${ICON[r.status]} ${r.name.padEnd(width)}  ${r.detail}`);
    if (r.status !== "ok" && r.fix) console.log(`    ${" ".repeat(width)}  → ${r.fix}${r.href ? ` (${r.href})` : ""}`);
  }
}
const blocking = results.filter((r) => r.need === "launch" && (r.status === "error" || r.status === "missing"));
console.log(blocking.length ? `\n${blocking.length} item(s) still to do before launch. Run \`npm run setup\` to add keys step by step.\n` : "\nEverything needed to launch is connected.\n");
process.exit(blocking.some((r) => r.status === "error") ? 1 : 0);

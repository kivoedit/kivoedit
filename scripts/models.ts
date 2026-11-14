/** Lists the Gemini models your API key can use, so you can set GEMINI_MODEL in .env. */
import { GoogleGenAI } from "@google/genai";
import { config, loadEnv } from "../engine/config";

async function main() {
  loadEnv();
  if (!config.geminiKey) {
    console.error("Add GEMINI_API_KEY to .env first (get one at https://aistudio.google.com/apikey).");
    process.exit(1);
  }
  const ai = new GoogleGenAI({ apiKey: config.geminiKey });
  const pager = await ai.models.list();
  const rows: string[] = [];
  for await (const m of pager) {
    const name = (m.name ?? "").replace(/^models\//, "");
    if (!name.includes("gemini")) continue;
    if (m.supportedActions && !m.supportedActions.includes("generateContent")) continue;
    rows.push(`  ${name.padEnd(40)} ${m.displayName ?? ""}`);
  }
  console.log(`Models available to your key (current GEMINI_MODEL=${config.geminiModel}):\n`);
  console.log(rows.sort().join("\n"));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

import { orderedPlans, type Plan } from "@/lib/plans";

/** Every limit of a plan, in the words the pricing pages use (old and new site). */
export const PLAN_ROWS: Array<{ label: string; get: (p: Plan) => string }> = [
  { label: "Videos", get: (p) => `${p.videos} / month` },
  { label: "Made by the AI director", get: (p) => `${p.directedEdits} / month` },
  { label: "Edit inside KivoEdit (chat, timeline, fixes)", get: (p) => (p.appEditor ? "Included" : "—") },
  { label: "Edit from Claude, Codex, Cursor, ChatGPT", get: () => "Included" },
  { label: "Footage per video", get: (p) => `${p.maxFootageMinutes} min` },
  { label: "Clips or links per video", get: (p) => `${p.maxClips}` },
  { label: "Export", get: (p) => `${p.resolution}${p.watermark ? " · watermark" : ""}` },
  { label: "Variations at once", get: (p) => `${p.maxVariations}` },
  { label: "Free changes per video", get: (p) => `${p.revisionsPerVideo}` },
  { label: "AI chat changes", get: (p) => `${p.chatChanges} / month` },
  { label: "Motion graphics & sound effects", get: () => "Included" },
  { label: "Rendering", get: (p) => (p.priority >= 2 ? "Priority" : "Standard") },
];

/** Checkout on: the paid plans side by side, every limit spelled out. Scrolls sideways on phones. */
export function PlanCompare() {
  const plans = orderedPlans().filter((p) => p.usd.monthly > 0);
  return (
    <section aria-labelledby="compare-h" className="px-4 pt-16 sm:px-5 sm:pt-24">
      <div className="mx-auto max-w-[1080px]">
        <h2 id="compare-h" className="text-center font-display text-[clamp(28px,3.6vw,40px)] font-extrabold tracking-[-0.035em] text-ink">
          Compare the plans
        </h2>
        <div className="mt-8 overflow-x-auto rounded-[28px] bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]">
          <table className="w-full min-w-[620px] text-left text-[14.5px]">
            <thead>
              <tr>
                <th scope="col" className="p-5 text-[13px] font-semibold text-faint">
                  What you get
                </th>
                {plans.map((p) => (
                  <th key={p.id} scope="col" className="p-5 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">
                    {p.name}
                    <span className="block font-sans text-[13px] font-medium tracking-normal text-faint">${p.usd.monthly} / month</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_ROWS.map((r) => (
                <tr key={r.label} className="border-t border-edge">
                  <th scope="row" className="p-5 font-normal text-fog">
                    {r.label}
                  </th>
                  {plans.map((p) => (
                    <td key={p.id} className="p-5 font-medium text-ink">
                      {r.get(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

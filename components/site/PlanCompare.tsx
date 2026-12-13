import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";
import { TEMPLATES } from "@/lib/formats";
import { chatLine, orderedPlans, PLANS } from "@/lib/plans";
import { IconCheck } from "../icons";

/** Every limit of a plan, in the words the pricing pages use (old and new site). */
export const PLAN_ROWS: Array<{ label: string; get: (p: (typeof PLANS)["free"]) => string }> = [
  { label: "Videos", get: (p) => (p.period === "lifetime" ? `${p.videos} total` : `${p.videos} / month`) },
  { label: "Made by the AI director", get: (p) => (p.period === "lifetime" ? `${p.directedEdits} total` : `${p.directedEdits} / month`) },
  { label: "Edit inside KivoEdit (chat, timeline, fixes)", get: (p) => (p.appEditor ? "Included" : "—") },
  { label: "Edit from Claude, Codex, Cursor, ChatGPT", get: () => "Included" },
  { label: "Footage per video", get: (p) => `${p.maxFootageMinutes} min` },
  { label: "Clips or links per video", get: (p) => `${p.maxClips}` },
  { label: "Export", get: (p) => `${p.resolution}${p.watermark ? " · watermark" : ""}` },
  { label: "Variations at once", get: (p) => `${p.maxVariations}` },
  { label: "Free changes per video", get: (p) => `${p.revisionsPerVideo}` },
  { label: "AI chat changes", get: (p) => (p.period === "lifetime" ? `${p.chatChanges} total` : `${p.chatChanges} / month`) },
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

/** Checkout off: what an account can do during the beta, from the free plan's own limits (lib/plans.ts). */
export function BetaIncluded() {
  const free = PLANS.free;
  const items = [
    `${free.videos} videos to start with`,
    `The AI director makes ${free.directedEdits >= free.videos ? (free.videos === 2 ? "both" : "all of them") : `${free.directedEdits} of them`}: it edits in your style and checks the result`,
    `Up to ${free.maxFootageMinutes} minutes of footage and ${free.maxClips} clips or links per video`,
    `Every style and template (${TEMPLATES.length}), and all ${CAPTION_STYLE_IDS.length} caption styles`,
    `Captions in ${CAPTION_LANGUAGES.length} languages, timed to the speech`,
    `Change anything after: ${chatLine(free.chatChanges, free.period)} with Kivo, and the timeline by hand as often as you like`,
    "Edit from Claude, ChatGPT, Cursor or Codex",
    `${free.resolution} downloads${free.watermark ? " with a small watermark" : ""}`,
  ];
  return (
    <section aria-labelledby="beta-h" className="px-4 pt-14 sm:px-5 sm:pt-20">
      <div className="mx-auto max-w-[860px] rounded-[28px] bg-white p-6 shadow-[inset_0_0_0_1px_var(--color-edge)] sm:p-10">
        <h2 id="beta-h" className="font-display text-[clamp(26px,3.2vw,34px)] font-extrabold tracking-[-0.03em] text-ink">
          What a beta account gets
        </h2>
        <ul className="mt-6 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
          {items.map((t) => (
            <li key={t} className="flex gap-3 text-[15.5px] leading-snug text-fog">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-volt text-white">
                <IconCheck className="size-3" />
              </span>
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-7 border-t border-edge pt-5 text-[14px] leading-relaxed text-faint">Failed edits never count as a video.</p>
      </div>
    </section>
  );
}

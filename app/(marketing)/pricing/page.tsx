import type { Metadata } from "next";
import { PricingTable } from "@/components/marketing/PricingTable";
import { FaqList } from "@/components/marketing/Sections";
import { Eyebrow } from "@/components/marketing/Landing";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Pricing", description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime." };

const ROWS: Array<{ label: string; get: (p: (typeof PLANS)["free"]) => string }> = [
  { label: "Videos", get: (p) => (p.period === "lifetime" ? `${p.videos} total` : `${p.videos} / month`) },
  { label: "Footage per video", get: (p) => `${p.maxFootageMinutes} min` },
  { label: "Clips or links per video", get: (p) => `${p.maxClips}` },
  { label: "Export", get: (p) => `${p.resolution}${p.watermark ? " · watermark" : ""}` },
  { label: "Variations at once", get: (p) => `${p.maxVariations}` },
  { label: "Free chat edits per video", get: (p) => `${p.revisionsPerVideo}` },
  { label: "Motion graphics & sound effects", get: () => "Included" },
  { label: "Connect Claude / Cursor / ChatGPT (MCP)", get: () => "Included" },
  { label: "Rendering", get: (p) => (p.priority >= 2 ? "Priority" : "Standard") },
];

export default function PricingPage() {
  const plans = Object.values(PLANS);
  return (
    <div className="spotlight">
      <div className="mx-auto max-w-6xl px-5 pb-28 pt-40 sm:px-6">
        <div className="text-center">
          <Eyebrow className="justify-center">Pricing</Eyebrow>
          <h1 className="mt-5 text-[clamp(44px,7vw,96px)] font-semibold leading-[0.92] tracking-[-0.045em]">
            Count videos, <em className="font-serif font-normal italic text-volt">not credits.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[17px] text-snow/65">Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click.</p>
        </div>
        <div className="mt-14">
          <PricingTable />
        </div>
        <div className="mt-24 overflow-x-auto rounded-[26px] border border-white/[0.08] bg-white/[0.02]">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08]">
                <th className="p-5 font-normal text-fog">Compare plans</th>
                {plans.map((p) => (
                  <th key={p.id} className="p-5 text-xl font-semibold">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label} className="border-b border-white/[0.06] last:border-0">
                  <td className="p-5 text-fog">{r.label}</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-5 text-snow/85">
                      {r.get(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mx-auto mt-24 max-w-3xl">
          <h2 className="mb-8 text-center text-4xl font-semibold tracking-tight">Billing questions</h2>
          <FaqList groups={["Plans & billing"]} />
        </div>
      </div>
    </div>
  );
}

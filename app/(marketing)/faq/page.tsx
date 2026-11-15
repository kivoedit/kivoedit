import type { Metadata } from "next";
import { FAQ } from "@/components/marketing/faq";
import { FaqList } from "@/components/marketing/Sections";
import { Eyebrow } from "@/components/marketing/Landing";

export const metadata: Metadata = { title: "FAQ", description: "Answers about Volt: footage, editing time, chat edits, motion graphics, MCP, plans and privacy." };

export default function FaqPage() {
  const groups = [...new Set(FAQ.map((f) => f.group))];
  return (
    <div className="spotlight">
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-14 sm:pt-20 sm:px-6">
        <Eyebrow>Help</Eyebrow>
        <h1 className="mt-5 font-display text-[clamp(40px,6.5vw,76px)] font-extrabold leading-[1.02] tracking-[-0.045em]">
          Questions, <span className="text-volt">answered.</span>
        </h1>
        {groups.map((g) => (
          <section key={g} className="mt-14">
            <h2 className="mb-5 font-display text-2xl font-bold tracking-tight">{g}</h2>
            <FaqList groups={[g]} />
          </section>
        ))}
      </div>
    </div>
  );
}

import { FAQ } from "./faq";

/** FAQ accordion (dark). */
export function FaqList({ groups, limit }: { groups?: string[]; limit?: number }) {
  const items = FAQ.filter((f) => !groups || groups.includes(f.group)).slice(0, limit);
  return (
    <div className="divide-y divide-white/[0.07] overflow-hidden rounded-[24px] border border-white/[0.08] bg-white/[0.02]">
      {items.map((f) => (
        <details key={f.q} className="group px-6 py-5 transition open:bg-white/[0.02]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium text-snow">
            {f.q}
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-fog transition group-open:rotate-45 group-open:border-volt group-open:text-volt">+</span>
          </summary>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-fog">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

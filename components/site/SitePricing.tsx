import Link from "next/link";
import { PLANS } from "@/lib/plans";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";

/** Checkout off: what's true today, with nothing to buy. */
export function PricingBeta({ inviteOnly }: { inviteOnly: boolean }) {
  return (
    <div className="crew-band relative isolate mx-auto mt-12 max-w-[860px] overflow-hidden rounded-[32px] px-6 pb-0 pt-10 text-center text-white shadow-[0_40px_80px_-40px_rgb(16_21_58/0.7)] sm:px-12 sm:pt-12">
      <div aria-hidden className="stitched-stars -z-10 opacity-70" />
      <p className="tag tag-blue">{inviteOnly ? "Invite-only beta" : "Free beta"}</p>
      <p className="mx-auto mt-4 max-w-[16em] font-display text-[clamp(30px,4.4vw,48px)] font-extrabold leading-[1.05] tracking-[-0.035em]">
        {inviteOnly ? "KivoEdit is open to invited creators" : `${PLANS.free.videos} free videos when you sign up`}
      </p>
      <p className="mx-auto mt-4 max-w-[34rem] text-[16px] leading-relaxed text-white/70">
        {inviteOnly
          ? "We're testing with a small group first. There's nothing to pay during the beta, and paid plans come after it."
          : "No card needed. There's nothing to pay during the beta, and paid plans come after it."}
      </p>
      {!inviteOnly && (
        <ul className="mx-auto mt-6 flex max-w-[36rem] flex-wrap justify-center gap-2 text-[13.5px] font-semibold">
          {["🎨 Every style", "💬 AI chat changes", "✂️ Full timeline editor", "🌍 Captions in 8 languages"].map((t) => (
            <li key={t} className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">
              {t}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-7 flex justify-center gap-2.5">
        <Link href={inviteOnly ? "/login" : "/app"} className="if-out pill pill-white pill-lg">
          {inviteOnly ? "I have an invite" : "Try it free"} <IconArrowRight className="size-4" />
        </Link>
        <Link href="/app" className="if-in pill pill-white pill-lg">
          Open KivoEdit <IconArrowRight className="size-4" />
        </Link>
      </div>
      <div className="mt-8 flex items-end justify-center gap-1" aria-hidden>
        <Kivo character="cap" mood="cheer" size={78} nap={false} />
        <Kivo character="kivo" mood="wave" size={112} nap={false} />
        <Kivo character="beat" mood="listen" size={78} nap={false} />
      </div>
    </div>
  );
}

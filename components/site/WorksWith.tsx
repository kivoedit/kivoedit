import { Kivo } from "../brand/Kivo";
import { APP_LOGOS, type AppLogo } from "../marketing/app-logos";

const APPS: Array<[AppLogo, string]> = [
  ["claude", "Claude"],
  ["openai", "ChatGPT"],
  ["cursor", "Cursor"],
];

const Logo = ({ logo, className = "size-[18px]" }: { logo: AppLogo; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={className}>
    <path fill="currentColor" d={APP_LOGOS[logo]} />
  </svg>
);

/**
 * Your AI runs KivoEdit over MCP: what it is in two lines and the apps, beside a short chat showing how it goes (an
 * illustration of the flow, not a real conversation).
 */
export function WorksWith({ titleClass = "font-display font-extrabold tracking-[-0.04em]" }: { titleClass?: string }) {
  return (
    <section id="works-with" aria-labelledby="works-h" className="scroll-mt-24 px-3 py-6 sm:px-5">
      <div className="rise-in mx-auto grid max-w-[1240px] items-center gap-10 overflow-hidden rounded-[36px] bg-[linear-gradient(135deg,#221445_0%,#2b0f33_50%,#0f1e4d_100%)] ring-1 ring-white/10 px-6 py-14 sm:rounded-[44px] sm:px-12 sm:py-16 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="tag tag-blue">✨ New</p>
          <h2 id="works-h" className={`mt-4 text-[clamp(32px,4.4vw,52px)] leading-[1.05] text-snow ${titleClass}`}>
            Edit right inside Claude and ChatGPT
          </h2>
          <p className="mt-4 max-w-[30rem] text-[16.5px] leading-relaxed text-fog">
            Connect KivoEdit once, then just ask your AI for the edit. It runs KivoEdit for you and sends back the link, no tab switching.
          </p>
          <ul className="mt-7 flex flex-wrap gap-2">
            {APPS.map(([logo, name]) => (
              <li key={logo} className="inline-flex h-11 items-center gap-2 rounded-full bg-white pl-3 pr-4 text-[14.5px] font-semibold text-snow shadow-[inset_0_0_0_1px_var(--color-edge),0_6px_16px_-10px_rgb(21_26_58/0.35)]">
                <Logo logo={logo} />
                {name}
              </li>
            ))}
          </ul>
        </div>

        <div aria-hidden className="relative mx-auto w-full max-w-[520px]">
          <div className="rounded-[28px] bg-white p-4 shadow-[0_30px_60px_-30px_rgb(21_26_58/0.45)] ring-1 ring-edge sm:p-5">
            <div className="flex items-center gap-2 border-b border-edge pb-3 text-[13px] font-semibold text-snow">
              <span className="flex size-7 items-center justify-center rounded-full bg-[#3a2a22] text-[#c96442]">
                <Logo logo="claude" className="size-4" />
              </span>
              Claude
              <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-fog">KivoEdit connected</span>
            </div>
            <div className="mt-4 flex justify-end">
              <p className="max-w-[80%] rounded-[18px] rounded-br-md bg-hot px-4 py-2.5 text-[14px] leading-snug text-white">
                Cut my 3 gym clips into a 20 s Reel in the Pulse style 💪
              </p>
            </div>
            <div className="mt-3 flex items-start gap-2">
              <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#3a2a22] text-[#c96442]">
                <Logo logo="claude" className="size-4" />
              </span>
              <div className="min-w-0 flex-1 rounded-[18px] rounded-tl-md bg-surface px-4 py-3 text-[14px] leading-snug text-snow">
                On it. KivoEdit is editing with Zap, the Pulse editor.
                <div className="mt-3 grid gap-1.5 text-[12.5px] text-fog">
                  <span className="flex items-center gap-2">✅ Cut the pauses and bad takes</span>
                  <span className="flex items-center gap-2">✅ Captions on every word</span>
                  <span className="flex items-center gap-2">✅ Music, sound effects and the Pulse look</span>
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-[14px] bg-white p-2 ring-1 ring-edge">
                  <span className="flex size-10 items-end justify-center overflow-hidden rounded-[10px] bg-[#e8ecff]">
                    <Kivo character="kivo" mood="cheer" size="80%" nap={false} tap={false} still />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">gym-reel.mp4 · 0:20</span>
                    <span className="block text-[12px] text-volt">kivoedit.com/v/… ready to post</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

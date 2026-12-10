import { APP_LOGOS, type AppLogo } from "../marketing/app-logos";

const APPS: Array<[AppLogo, string]> = [
  ["claude", "Claude"],
  ["openai", "ChatGPT"],
  ["cursor", "Cursor"],
];

/** The small "works with" row (the founder's call: a row, not a section): your AI can run KivoEdit over MCP. */
export function WorksWith() {
  return (
    <section id="works-with" aria-label="Works with your AI" className="scroll-mt-24 px-5 py-14">
      <div className="mx-auto flex max-w-[900px] flex-col items-center justify-center gap-4 text-center sm:flex-row sm:gap-6 sm:text-left">
        <p className="max-w-[22rem] text-[15.5px] leading-relaxed text-fog">
          <span className="tag tag-blue mr-2 align-[2px]">New</span>
          <strong className="font-semibold text-ink">Works with your AI.</strong> Ask Claude, ChatGPT or Cursor to edit a video and they run KivoEdit for you.
        </p>
        <ul className="flex flex-wrap justify-center gap-2">
          {APPS.map(([logo, name]) => (
            <li key={logo} className="inline-flex h-11 items-center gap-2 rounded-full bg-white pl-3 pr-4 text-[14.5px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-edge)]">
              <svg viewBox="0 0 24 24" aria-hidden className="size-[18px]">
                <path fill="currentColor" d={APP_LOGOS[logo]} />
              </svg>
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

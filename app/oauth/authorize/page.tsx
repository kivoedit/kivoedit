import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/art";
import { Kivo } from "@/components/brand/Kivo";
import { IconCheck } from "@/components/icons";
import { buttonClass } from "@/components/ui";
import { getSession } from "@/lib/api";
import { appOrigin, checkAuthRequest, type AuthParams } from "@/lib/oauth";

export const metadata: Metadata = { title: "Connect an app", robots: { index: false, follow: false } };

const FIELDS = ["response_type", "client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource"] as const;

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="knit flex min-h-dvh flex-col bg-surface px-5 py-6 text-snow sm:px-10">
      <Link href="/" aria-label="KivoEdit home" className="inline-flex min-h-11 items-center gap-2.5 self-start">
        <span className="grid size-11 place-items-center rounded-full bg-white shadow-nav">
          <LogoMark className="size-[62%]" />
        </span>
        <span className="text-[19px] font-extrabold tracking-[-0.04em]">KivoEdit</span>
      </Link>
      <main className="flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-[460px]">{children}</div>
      </main>
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <div className="rounded-[24px] bg-white p-6 ring-1 ring-edge sm:p-8">
      <Kivo size={72} mood="oops" nap={false} />
      <h1 className="mt-3 font-display text-[24px] font-bold tracking-[-0.03em]">Can&apos;t connect this app</h1>
      <p className="mt-2 text-[15px] text-fog">{text}</p>
    </div>
  );
}

/** Where the app sends the person back to, said plainly (a localhost port is an app on this computer). */
function where(uri: string) {
  const u = new URL(uri);
  return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ? `an app on this computer (${u.host})` : u.host;
}

/**
 * /oauth/authorize: an MCP app (Claude, ChatGPT, Claude Code…) sends the person here to connect to KivoEdit. The
 * request is checked first (lib/oauth.ts): a bad app or address shows an error and never redirects; other errors go
 * back to the app. Signed out → sign in, then back here. Signed in → what the app will be able to do, where the person
 * goes back to (so a look-alike name can't hide where the code goes), and Allow / Cancel.
 */
export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const p: AuthParams = {};
  for (const k of FIELDS) {
    const v = sp[k];
    if (Array.isArray(v)) {
      return (
        <Shell>
          <Problem text="The app sent a sign-in setting twice. Go back to it and connect again." />
        </Shell>
      );
    }
    if (typeof v === "string" && v) p[k] = v;
  }
  const origin = appOrigin();
  const check = checkAuthRequest(p, origin);
  if (!check.ok) {
    if ("show" in check) {
      return (
        <Shell>
          <Problem text={check.show} />
        </Shell>
      );
    }
    redirect(check.redirect);
  }
  const session = await getSession().catch(() => null);
  if (!session) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${new URLSearchParams(p as Record<string, string>)}`)}`);

  const { client, redirectUri } = check.req;
  const hidden: Record<string, string> = { ...(p as Record<string, string>), redirect_uri: redirectUri };
  const can = ["Make videos from your clips and change them", "See your videos and how far along they are", "Use your plan: each video and AI change counts as usual"];
  return (
    <Shell>
      <div className="rounded-[24px] bg-white p-6 shadow-[0_30px_60px_-40px_rgb(12_12_12/0.35)] ring-1 ring-edge sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-faint">Connect an app</p>
          <Kivo size={64} mood="listen" still nap={false} />
        </div>
        <h1 className="mt-1 font-display text-[clamp(26px,3.4vw,32px)] font-extrabold leading-[1.1] tracking-[-0.04em] [overflow-wrap:anywhere]">
          <span className="text-volt">{client.name}</span> wants to use your KivoEdit
        </h1>
        <p className="mt-2 text-[15px] text-fog [overflow-wrap:anywhere]">
          Signed in as <b className="font-semibold text-snow">{session.user.email}</b>
        </p>
        <p className="mt-6 text-[14px] font-semibold">It will be able to</p>
        <ul className="mt-2.5 space-y-2 text-[14.5px] text-snow/90">
          {can.map((t) => (
            <li key={t} className="flex gap-2.5">
              <IconCheck className="mt-0.5 size-4 shrink-0 text-snow" />
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-6 rounded-[14px] bg-surface px-4 py-3 text-[13.5px] leading-snug text-fog ring-1 ring-edge [overflow-wrap:anywhere]">
          You&apos;ll go back to <b className="font-semibold text-snow">{where(redirectUri)}</b>. Only allow apps you trust. You can disconnect it any time in Connections.
        </p>
        <form method="post" action="/api/oauth/authorize" className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <button type="submit" name="decision" value="deny" className={buttonClass("outline", "md", "rounded-xl")}>
            Cancel
          </button>
          <button type="submit" name="decision" value="allow" className={buttonClass("volt", "md", "rounded-xl px-6")}>
            Allow
          </button>
        </form>
      </div>
    </Shell>
  );
}

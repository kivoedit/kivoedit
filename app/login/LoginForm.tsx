"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { Kivo } from "@/components/brand/Kivo";
import { Button, Spinner } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

type TurnstileApi = { render: (el: HTMLElement, opts: Record<string, unknown>) => string; remove: (id: string) => void };
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Cloudflare Turnstile without a dependency: rendered once its script is ready, removed on unmount, fresh on every `round`. */
function Turnstile({ siteKey, round, onToken }: { siteKey: string; round: number; onToken: (token: string | null) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const ts = window.turnstile;
    if (!ready || !ts || !el.current) return;
    const id = ts.render(el.current, {
      sitekey: siteKey,
      action: "sign_in",
      appearance: "interaction-only",
      callback: (t: string) => onToken(t),
      "expired-callback": () => onToken(null),
      "error-callback": () => onToken(null),
    });
    return () => {
      ts.remove(id);
      onToken(null);
    };
  }, [ready, siteKey, round, onToken]);
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={el} className="flex justify-center empty:hidden" />
    </>
  );
}

export function LoginForm({
  next,
  googleEnabled,
  turnstileSiteKey = null,
  initialError = null,
}: {
  next: string;
  googleEnabled: boolean;
  turnstileSiteKey?: string | null;
  /** Why the last sign-in failed, when Better Auth sent the browser back here (signInError in page.tsx). */
  initialError?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "google">("idle");
  const [error, setError] = useState<string | null>(initialError);
  // Where a failed sign-in lands (an expired link, an address that isn't invited): back here, with ?error=CODE.
  const errorCallbackURL = `/login?next=${encodeURIComponent(next)}`;
  // Turnstile: the token for the next request (each works once), and a counter that asks for a fresh one.
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaRound, setCaptchaRound] = useState(0);
  const waitingForCheck = Boolean(turnstileSiteKey) && !captcha;
  // Development without email set up: the server hands the sign-in link back so it can be opened right here.
  const [devLink, setDevLink] = useState<string | null>(null);

  const google = async () => {
    setError(null);
    setState("google");
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL });
    if (error) {
      setError(error.message ?? "Google sign-in failed.");
      setState("idle");
    }
  };

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setState("sending");
    const { error } = await authClient.signIn.magicLink({
      email: email.trim(),
      callbackURL: next,
      errorCallbackURL,
      ...(captcha ? { fetchOptions: { headers: { "x-turnstile-token": captcha } } } : {}),
    });
    if (turnstileSiteKey) setCaptchaRound((n) => n + 1);
    if (error) {
      setError(error.message ?? "Couldn't send the link. Check the email address.");
      setState("idle");
      return;
    }
    setState("sent");
    if (process.env.NODE_ENV !== "production") {
      const r = await fetch(`/api/dev/sign-in-link?email=${encodeURIComponent(email.trim())}`).catch(() => null);
      if (r?.ok) setDevLink(((await r.json()) as { url?: string }).url ?? null);
    }
  };

  if (state === "sent") {
    return (
      <div role="status" className="login-sent mt-8">
        <Kivo size={88} mood="cheer" nap={false} />
        <p className="mt-3 font-display text-[22px] font-bold tracking-[-0.03em] text-snow">Check your inbox</p>
        <p className="mt-1 text-[14.5px] leading-snug text-fog">
          We sent a sign-in link to <span className="font-semibold text-snow [overflow-wrap:anywhere]">{email}</span>. It expires in 10 minutes.
        </p>
        <ul className="mt-4 w-full space-y-2 text-left text-[13.5px] text-fog">
          {["Open the email from KivoEdit and tap the link", "It brings you straight back here, signed in", "Not there in a minute? Look in spam or promotions"].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" /> {t}
            </li>
          ))}
        </ul>
        {devLink && (
          <a href={devLink} className="btn btn-primary mt-5 inline-flex h-12 w-full items-center justify-center text-[15px] font-semibold">
            Open the sign-in link (development) <IconArrowRight className="size-4" />
          </a>
        )}
        <button
          type="button"
          className="mt-4 min-h-11 text-sm font-semibold text-snow underline decoration-edge-2 underline-offset-4 hover:decoration-snow"
          onClick={() => {
            setDevLink(null);
            setState("idle");
          }}
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="mt-7 space-y-4">
      <button
        type="button"
        onClick={google}
        disabled={!googleEnabled || state !== "idle"}
        title={googleEnabled ? undefined : "Google sign-in isn't configured yet"}
        className="btn btn-white h-14 w-full text-[16px] disabled:pointer-events-none disabled:opacity-50"
      >
        {state === "google" ? <Spinner /> : <GoogleIcon />}
        Continue with Google
      </button>
      {!googleEnabled && <p className="-mt-1.5 text-center text-[11.5px] text-faint">Google sign-in turns on once it's configured. Use your email for now.</p>}
      <div className="flex items-center gap-3 text-[12.5px] text-faint">
        <span className="h-px flex-1 bg-edge" /> or with email <span className="h-px flex-1 bg-edge" />
      </div>
      <form onSubmit={sendLink} className="space-y-3">
        <label htmlFor="login-email" className="block text-[14px] font-semibold text-snow">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          aria-describedby={error ? "login-error" : undefined}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-14 w-full rounded-[14px] border border-edge-2 bg-white px-4 text-[16px] text-snow outline-none transition placeholder:text-faint focus:border-volt focus:ring-4 focus:ring-[#e6edfc]"
        />
        {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} round={captchaRound} onToken={setCaptcha} />}
        <Button type="submit" size="lg" className="h-14 w-full text-[16px] font-semibold" disabled={state !== "idle" || waitingForCheck}>
          {state === "sending" ? <Spinner /> : null}
          Continue with email <IconArrowRight className="size-4" />
        </Button>
        <p className="text-center text-[12px] text-faint">{waitingForCheck && state === "idle" ? "Checking your browser, one moment…" : "We'll email you a sign-in link. No password to remember."}</p>
      </form>
      {error && (
        <p id="login-error" role="alert" className="rounded-[14px] border-l-4 border-danger bg-danger/[0.06] px-3.5 py-2.5 text-sm text-snow">
          {error}
        </p>
      )}
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1 text-[12.5px] text-fog">
        {["No editing skills needed", "Ready in about 2 minutes", "Cancel anytime"].map((t) => (
          <li key={t} className="inline-flex items-center gap-1">
            <IconCheck className="size-3.5 text-volt" /> {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6a5.1 5.1 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}

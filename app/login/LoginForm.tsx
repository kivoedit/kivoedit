"use client";
import { useState } from "react";
import { IconArrowRight, IconMail } from "@/components/icons";
import { Button, Spinner } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ next, googleEnabled }: { next: string; googleEnabled: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "google">("idle");
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    setError(null);
    setState("google");
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next });
    if (error) {
      setError(error.message ?? "Google sign-in failed.");
      setState("idle");
    }
  };

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setState("sending");
    const { error } = await authClient.signIn.magicLink({ email: email.trim(), callbackURL: next });
    if (error) {
      setError(error.message ?? "Couldn't send the link. Check the email address.");
      setState("idle");
    } else setState("sent");
  };

  if (state === "sent") {
    return (
      <div className="mt-8 rounded-2xl border border-edge bg-night-3 p-5 text-center">
        <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-volt text-ink">
          <IconMail className="size-5" />
        </div>
        <p className="font-medium">Check your inbox</p>
        <p className="mt-1 text-sm text-fog">
          We sent a sign-in link to <span className="text-snow">{email}</span>. It expires in 10 minutes.
        </p>
        <button type="button" className="mt-4 text-sm text-volt underline" onClick={() => setState("idle")}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-4">
      <Button type="button" variant="outline-dark" size="lg" className="w-full" onClick={google} disabled={!googleEnabled || state !== "idle"} title={googleEnabled ? undefined : "Google sign-in isn't configured yet"}>
        {state === "google" ? <Spinner /> : <GoogleIcon />}
        Continue with Google
      </Button>
      {!googleEnabled && <p className="-mt-1.5 text-center text-[11px] text-fog">Google sign-in turns on once it's configured — use email for now.</p>}
      <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-fog">
        <span className="h-px flex-1 bg-edge" /> or <span className="h-px flex-1 bg-edge" />
      </div>
      <form onSubmit={sendLink} className="space-y-3">
        <label htmlFor="login-email" className="block text-left text-sm font-medium text-snow/85">
          Email address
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
          className="h-12 w-full rounded-2xl border border-edge-2 bg-night-3 px-4 text-snow outline-none placeholder:text-fog focus:border-volt/60"
        />
        <Button type="submit" size="lg" className="w-full" disabled={state !== "idle"}>
          {state === "sending" ? <Spinner /> : null}
          Email me a sign-in link <IconArrowRight className="size-4" />
        </Button>
      </form>
      {error && (
        <p id="login-error" role="alert" className="rounded-xl bg-danger/15 px-3 py-2 text-sm text-[#ff8a8e]">
          {error}
        </p>
      )}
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

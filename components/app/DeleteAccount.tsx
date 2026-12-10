"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { api } from "@/lib/client-api";
import { Button, Spinner } from "../ui";

const field = "h-11 w-full rounded-xl border border-edge-2 bg-white px-3 text-[16px] text-snow outline-none placeholder:text-faint focus:border-snow/50 sm:max-w-xs sm:text-[14px]";
// Plain class strings, not Button variants: cx() doesn't merge classes, so a variant's bg/text colour would win over red.
const base = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-semibold transition duration-150 disabled:pointer-events-none disabled:opacity-45";
const outlineDanger = `${base} mt-4 h-9 border border-danger/40 bg-white px-3.5 text-sm text-danger hover:bg-danger/10`;
const solidDanger = `${base} h-11 bg-danger px-4 text-[15px] text-white hover:bg-danger/90`;

/** Self-serve account deletion (DELETE /api/account). The user types their email address to confirm. */
export function DeleteAccount({ email, paid }: { email: string; paid: boolean }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/account", { method: "DELETE", body: { confirm: typed.trim() } });
      await authClient.signOut().catch(() => undefined);
      document.cookie = "kivo_in=; Max-Age=0; path=/"; // the signed-in hint for cached pages (proxy.ts)
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete your account. Please try again.");
      setBusy(false);
    }
  };

  const close = () => {
    setOpen(false);
    setTyped("");
    setError(null);
  };

  return (
    <section className="mt-12 rounded-[24px] border border-edge bg-night-2 p-6">
      <h2 className="text-lg font-medium">Delete account</h2>
      <p className="mt-1 max-w-2xl text-sm text-fog">
        Permanently deletes your account, every video and clip, your connections and API keys.{paid ? " Your paid plan ends right away and won't renew." : ""} This can&apos;t be undone.
      </p>
      {!open ? (
        <button type="button" className={outlineDanger} onClick={() => setOpen(true)}>
          Delete my account
        </button>
      ) : (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches && !busy) void remove();
          }}
        >
          <label htmlFor="delete-confirm" className="text-sm text-snow">
            Type <span className="font-medium">{email}</span> to confirm
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input id="delete-confirm" type="email" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={email} className={field} />
            <div className="flex gap-2">
              <button type="submit" className={solidDanger} disabled={!matches || busy}>
                {busy && <Spinner className="size-3.5" />} Delete forever
              </button>
              <Button type="button" size="md" variant="ghost-dark" disabled={busy} onClick={close}>
                Cancel
              </Button>
            </div>
          </div>
        </form>
      )}
      {error && <p className="mt-3 rounded-2xl bg-danger/15 px-4 py-3 text-sm text-danger">{error}</p>}
    </section>
  );
}

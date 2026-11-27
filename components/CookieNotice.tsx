"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "kivoedit-cookie-notice";

/**
 * KivoEdit sets only strictly necessary cookies (the sign-in session and sign-in security), which don't need consent —
 * so this is a notice, not a consent wall: one line, a link to the policy, dismissed once per device.
 * If analytics or ads are ever added, this must become a real opt-in (see /cookies).
 * It stays out of the signed-in app: people have seen it on the site and sign-in page by then, and there it would sit
 * on top of the chat box and the menu.
 */
export function CookieNotice() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(!localStorage.getItem(KEY));
    } catch {
      setShow(false);
    }
  }, []);
  if (!show || path === "/app" || path?.startsWith("/app/")) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode: just hide it */
    }
    setShow(false);
  };
  return (
    <div role="region" aria-label="Cookies" className="glass fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md animate-rise items-center gap-3 rounded-full p-1.5 pl-5 text-[13px] text-fog shadow-lift sm:bottom-5 sm:left-5 sm:right-auto sm:mx-0">
      <p className="min-w-0 flex-1 leading-snug">
        Only essential cookies to keep you signed in. No ads, no tracking.{" "}
        <Link href="/cookies" className="font-medium text-snow underline underline-offset-2">
          Cookie policy
        </Link>
      </p>
      <button type="button" onClick={close} className="btn btn-primary h-10 shrink-0 rounded-full px-5 text-[14px]">
        OK
      </button>
    </div>
  );
}

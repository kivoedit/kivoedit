"use client";
import { useEffect, useState } from "react";

const KEY = "kivoedit-pwa-install-dismissed";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Registers the service worker and offers a subtle, dismissible install
 * prompt (Android/Chrome beforeinstallprompt; iOS Add to Home Screen hint).
 * Hidden when already installed (standalone) or previously dismissed.
 */
export function PwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isSafari = /safari/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (isIos && isSafari) {
      timer = setTimeout(() => {
        setIosHint(true);
        setShow(true);
      }, 4000);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!show) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
    setShow(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setShow(false);
    else dismiss();
    setDeferred(null);
  };

  return (
    <div
      role="region"
      aria-label="Install KivoEdit"
      className="glass fixed inset-x-3 bottom-3 z-[61] mx-auto flex max-w-md animate-rise items-center gap-3 rounded-full p-1.5 pl-5 text-[13px] text-fog shadow-lift sm:bottom-5 sm:right-5 sm:left-auto sm:mx-0"
    >
      <p className="min-w-0 flex-1 leading-snug">
        {iosHint ? (
          <>
            Install <span className="font-medium text-snow">KivoEdit</span>: tap Share, then
            &ldquo;Add to Home Screen&rdquo;.
          </>
        ) : (
          <>
            Install <span className="font-medium text-snow">KivoEdit</span> app for faster access
            to Studio.
          </>
        )}
      </p>
      {!iosHint && (
        <button
          type="button"
          onClick={install}
          className="btn btn-primary h-10 shrink-0 rounded-full px-5 text-[14px]"
        >
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="h-10 w-10 shrink-0 rounded-full text-[16px] leading-none"
      >
        ×
      </button>
    </div>
  );
}

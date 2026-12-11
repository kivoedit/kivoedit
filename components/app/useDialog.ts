"use client";
import { useEffect, type RefObject } from "react";

const focusables = (root: HTMLElement | null) => (root ? [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])")] : []);

/**
 * A modal dialog's keyboard and scroll rules (the upgrade dialog, the phone account sheet): keeps Tab inside it, closes
 * on Escape, locks the page's scroll, and gives focus and scroll back when it closes. Focus moves to the dialog as soon
 * as it opens; once `ready`, to its primary action (data-primary="true") or its first control other than Close.
 * `close` must keep its identity between renders (useCallback), or the dialog re-arms on every render.
 */
export function useDialog(open: boolean, ready: boolean, root: RefObject<HTMLDivElement | null>, close: () => void) {
  // Runs first (declaration order): remembers what had focus before the dialog takes it, so closing returns there.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const items = () => focusables(root.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const list = items();
      if (!list.length) return;
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [open, root, close]);

  // Move focus in as soon as it opens, then to the primary action once the dialog is ready.
  useEffect(() => {
    if (!open) return;
    const list = focusables(root.current);
    const target = ready ? (list.find((el) => el.dataset.primary === "true") ?? list.find((el) => el.getAttribute("aria-label") !== "Close")) : null;
    (target ?? root.current)?.focus();
  }, [open, ready, root]);
}

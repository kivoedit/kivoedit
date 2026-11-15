import type { KeyboardEvent } from "react";

/**
 * Enter-to-submit for text fields. Shift+Enter keeps a newline, and an Enter that confirms IME composition
 * (Hindi, Japanese, Korean, Chinese keyboards…) never submits. `modifier: true` = Cmd/Ctrl+Enter submits instead.
 * Keep a visible submit button too — virtual keyboards don't always send Enter.
 */
export function enterToSubmit(submit: () => void, opts: { modifier?: boolean } = {}) {
  return (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.altKey) return;
    const mod = e.metaKey || e.ctrlKey;
    if (opts.modifier ? !mod : mod) return;
    e.preventDefault();
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (!e.repeat) submit();
  };
}

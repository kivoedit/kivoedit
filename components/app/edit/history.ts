/**
 * Undo and redo for the timeline editor's draft (edit/useDraft.ts): up to 100 steps. A burst of changes with the same
 * name (typing in a field, dragging a trim handle or a slider) is one step; a pause of a second or more starts the
 * next. Each step keeps the whole state before it and the name of the change that left it, for "Undo trimmed shot 2".
 */

export interface Snapshot<T> {
  state: T;
  /** The change that left this state ("Trimmed shot 2"): what undoing it brings back. */
  label: string;
}

export interface History<T> {
  past: Snapshot<T>[];
  future: Snapshot<T>[];
  /** The last change recorded, for grouping a burst of the same change. */
  last: { label: string; at: number } | null;
}

export const HISTORY_LIMIT = 100;
/** Changes with the same name closer together than this are one step. */
export const BURST_MS = 1000;

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [], last: null });

/**
 * `before` is about to change by `label` at `at` (ms). Starts a new step unless it continues a burst of the same change.
 * A new change clears what could be redone. Unnamed changes are never grouped.
 */
export function record<T>(h: History<T>, before: T, label: string, at: number): History<T> {
  const burst = label !== "" && h.last !== null && h.last.label === label && at - h.last.at < BURST_MS;
  return {
    past: burst ? h.past : [...h.past, { state: before, label }].slice(-HISTORY_LIMIT),
    future: [],
    last: { label, at },
  };
}

/** Step back: the state before the last change, with what was current kept for redo. Null when there's nothing to undo. */
export function undo<T>(h: History<T>, current: T): { history: History<T>; state: T; label: string } | null {
  const prev = h.past.at(-1);
  if (!prev) return null;
  return { history: { past: h.past.slice(0, -1), future: [...h.future, { state: current, label: prev.label }], last: null }, state: prev.state, label: prev.label };
}

/** Step forward again after an undo. Null when there's nothing to redo. */
export function redo<T>(h: History<T>, current: T): { history: History<T>; state: T; label: string } | null {
  const next = h.future.at(-1);
  if (!next) return null;
  return { history: { past: [...h.past, { state: current, label: next.label }], future: h.future.slice(0, -1), last: null }, state: next.state, label: next.label };
}

"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deriveCut, deriveEdl } from "@/engine/derive";
import { pickForEdit } from "@/engine/music-pick";
import type { EDL, EditOptions, ManualEdit } from "@/engine/types";
import { api } from "@/lib/client-api";
import type { PreviewData } from "@/lib/preview";

/**
 * The live preview's data for a version (lib/preview.ts), fetched once per version and refreshed while the worker
 * is still making the clips' preview copies, and the EDL a draft turns into: the same derive the server runs for a
 * hand edit (engine/derive.ts), so the preview plays what "Save" will render.
 */
export function usePreviewData(versionId: string | null) {
  const [data, setData] = useState<PreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tries = useRef(0);

  const load = useCallback(async () => {
    if (!versionId) return;
    try {
      const d = await api<PreviewData>(`/api/versions/${versionId}/preview`);
      setData((prev) => settle(prev, d));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the preview.");
    }
  }, [versionId]);

  // A new version: the old data stays until the new arrives (data.versionId says which it is), so the player doesn't
  // drop back to the render while it loads.
  useEffect(() => {
    tries.current = 0;
    void load();
  }, [load]);

  // Preview copies still being made: look again in a while (the uploads play meanwhile where the browser can). Later,
  // every couple of hours, so the signed links never run out under an open editor.
  useEffect(() => {
    if (!data) return;
    const soon = data.pending && tries.current <= 20;
    const id = setTimeout(
      () => {
        tries.current++;
        void load();
      },
      soon ? 8000 : 2 * 3600_000,
    );
    return () => clearTimeout(id);
  }, [data, load]);

  return { data, error, reload: load };
}

const bare = (url: string) => url.split("?")[0];
/** A signed link with more than a couple of hours left (links without an expiry never run out). */
const lasting = (url: string) => {
  const exp = /[?&]exp=(\d+)/.exec(url)?.[1];
  return !exp || Number(exp) * 1000 - Date.now() > 2.5 * 3600_000;
};
const keep = (old: string | undefined, next: string) => (old && bare(old) === bare(next) && lasting(old) ? old : next);

/**
 * A refresh of the preview data, keeping the links it already has where they still point at the same file (each
 * fetch signs them afresh, and a new link would make the player load that footage again). Nothing changed: the same
 * object, so nothing downstream runs.
 */
function settle(prev: PreviewData | null, next: PreviewData): PreviewData {
  if (!prev || prev.versionId !== next.versionId) return next;
  const merged: PreviewData = {
    ...next,
    sources: next.sources.map((s) => ({ ...s, url: keep(prev.sources.find((o) => o.id === s.id)?.url, s.url) })),
    broll: Object.fromEntries(Object.entries(next.broll).map(([k, url]) => [k, keep(prev.broll[k], url)])),
  };
  return JSON.stringify(merged) === JSON.stringify(prev) ? prev : merged;
}

/** A hand edit applied to the version in the browser, and the options it leaves; null when it can't be (no clip left). */
function derive(data: PreviewData, edit: ManualEdit): { edl: EDL; options: EditOptions } | null {
  try {
    const sources = data.sources.map((s) => ({ id: s.id, duration: s.duration, hasAudio: s.hasAudio }));
    const picked = pickForEdit(data.tracks, data.edl, data.options, edit);
    const cut = deriveCut(data.edl, data.options, edit, sources, picked);
    const edl = deriveEdl(data.edl, cut, edit, {
      sources: data.sources.map((s) => ({ id: s.id, name: s.name, duration: s.duration, width: s.width, height: s.height, hasAudio: s.hasAudio })),
      analyses: data.sources.map((s) => ({ assetId: s.id, words: s.words })),
      emojis: Boolean(data.emojiBase),
    });
    return { edl, options: cut.options };
  } catch {
    return null;
  }
}

/** A hand edit applied to the version in the browser; null when it can't be (no clip left). */
export const deriveDraft = (data: PreviewData, edit: ManualEdit): EDL | null => derive(data, edit)?.edl ?? null;

/**
 * Hand edits applied one after another, each on the result of the last, as the server will render them (one is
 * rendering while the others wait). Null when one can't be applied.
 */
export function deriveSteps(data: PreviewData, edits: ManualEdit[]): { edl: EDL; options: EditOptions } | null {
  let cur = data;
  let out: { edl: EDL; options: EditOptions } | null = null;
  for (const e of edits) {
    out = derive(cur, e);
    if (!out) return null;
    cur = { ...cur, edl: out.edl, options: out.options };
  }
  return out;
}

/** The draft's EDL, kept while an edit leaves nothing playable (the last good one stays on screen). */
export function useDraftEdl(data: PreviewData | null, edit: ManualEdit | null): EDL | null {
  const last = useRef<EDL | null>(null);
  return useMemo(() => {
    if (!data || !edit) return (last.current = null);
    const edl = deriveDraft(data, edit);
    if (edl) last.current = edl;
    return last.current;
  }, [data, edit]);
}

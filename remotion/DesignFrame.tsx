import { useLayoutEffect, useMemo, useRef, useState, useEffect } from "react";
import { cancelRender, continueRender, delayRender, getRemotionEnvironment } from "remotion";
import type { DesignData } from "../engine/design";
import { designPage } from "../engine/design-page";
import { fontFile } from "./fonts";

/**
 * A designed look, drawn by its own page (engine/design-page.ts: the tuned HTML and CSS every look is drawn with) in an
 * iframe that follows the composition's clock. The iframe keeps the page's styles to itself and measures text at the
 * edit's real size, even when the editor's preview shows it scaled down.
 */

export type LookWindow = Window & {
  __init?: (data: unknown) => void;
  __frame?: (t: number) => unknown;
  __bounds?: () => { y: number; h: number } | null;
};

/** The look's page, with only that look's fonts. */
export const lookPage = (look: string) => designPage(fontFile, look);

/** The page's window once every font it declares has loaded (text is fitted to its box, so it must be measured in the real font). */
export async function pageReady(f: HTMLIFrameElement): Promise<LookWindow> {
  const win = f.contentWindow as LookWindow | null;
  const doc = f.contentDocument;
  if (!win || !doc || !win.__init) throw new Error("the look's page didn't load");
  await Promise.all(Array.from(doc.fonts).map((x) => x.load().catch(() => null)));
  await doc.fonts.ready;
  return win;
}

export function DesignFrame({ look, data, t, width, height }: { look: string; data: DesignData; t: number; width: number; height: number }) {
  const html = useMemo(() => lookPage(look), [look]);
  const [win, setWin] = useState<LookWindow | null>(null);
  const [handle] = useState(() => (getRemotionEnvironment().isRendering ? delayRender(`Loading the ${look} look`) : null));
  const drawnFor = useRef<DesignData | null>(null);

  // The page redraws for new data (the next beat) without loading again.
  useLayoutEffect(() => {
    if (!win) return;
    if (drawnFor.current !== data) {
      win.__init?.(data);
      drawnFor.current = data;
    }
    win.__frame?.(t);
  }, [win, data, t]);

  useEffect(() => {
    if (win && handle !== null) continueRender(handle);
  }, [win, handle]);

  return (
    <iframe
      title="Look"
      aria-hidden
      tabIndex={-1}
      srcDoc={html}
      onLoad={(e) => {
        const f = e.currentTarget;
        pageReady(f).then(setWin, (err: unknown) => {
          const error = err instanceof Error ? err : new Error(String(err));
          if (handle !== null) cancelRender(error);
          else console.warn(`[look] ${error.message}`);
        });
      }}
      style={{ position: "absolute", left: 0, top: 0, width, height, border: 0, background: "transparent", colorScheme: "normal", pointerEvents: "none" }}
    />
  );
}

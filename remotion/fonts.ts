import { useEffect, useState } from "react";
import { cancelRender, continueRender, delayRender, getRemotionEnvironment, staticFile } from "remotion";

/**
 * The bundled fonts our graphics draw with (public/fonts, the same files libass and the designed looks use), under
 * their own family names so they never clash with the app's fonts when the editor's preview draws them.
 */

const DEVA_RANGE = "U+0900-097F,U+1CD0-1CFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF";

const FACES: Array<[family: string, file: string, weight: string, range?: string]> = [
  ["KV Poppins", "Poppins-Black.ttf", "900"],
  ["KV Poppins", "Poppins-ExtraBold.ttf", "800"],
  ["KV Anton", "Anton-Regular.ttf", "400"],
  ["KV Bebas", "BebasNeue-Regular.ttf", "400"],
  ["KV Marker", "PermanentMarker-Regular.ttf", "400"],
  ["KV Bangers", "Bangers-Regular.ttf", "400"],
  // Hindi words fall back to Noto Sans Devanagari in every family.
  ["KV Deva", "NotoSansDevanagari-Variable.ttf", "100 900", DEVA_RANGE],
];

/** CSS font stacks for the graphics. */
export const FONT = {
  poppins: '"KV Poppins", "KV Deva", sans-serif',
  anton: '"KV Anton", "KV Deva", sans-serif',
  bebas: '"KV Bebas", "KV Deva", sans-serif',
  marker: '"KV Marker", "KV Deva", sans-serif',
  bangers: '"KV Bangers", "KV Deva", sans-serif',
};

/** A bundled font's URL: from the bundle's public folder when rendering, /fonts/... in the editor. */
export const fontFile = (file: string) => staticFile(`fonts/${file}`);

let loading: Promise<void> | null = null;

export function loadFonts(): Promise<void> {
  loading ??= Promise.all(
    FACES.map(async ([family, file, weight, range]) => {
      const face = new FontFace(family, `url("${fontFile(file)}")`, { weight, ...(range ? { unicodeRange: range } : {}) });
      document.fonts.add(await face.load());
    }),
  ).then(
    () => undefined,
    (e: unknown) => {
      // A failed download is tried again next time (the editor stays open for hours).
      loading = null;
      throw e;
    },
  );
  return loading;
}

/**
 * True once the fonts are in. While rendering, the frame waits for them (delayRender) and is released only after the
 * component has redrawn with the real fonts, so no frame is ever captured in a fallback face.
 */
export function useFonts(): boolean {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => (getRemotionEnvironment().isRendering ? delayRender("Loading the graphics' fonts") : null));
  useEffect(() => {
    let live = true;
    loadFonts().then(
      () => live && setReady(true),
      (e: unknown) => {
        if (handle !== null) cancelRender(e instanceof Error ? e : new Error(String(e)));
      },
    );
    return () => {
      live = false;
    };
  }, [handle]);
  useEffect(() => {
    if (ready && handle !== null) continueRender(handle);
  }, [ready, handle]);
  return ready;
}

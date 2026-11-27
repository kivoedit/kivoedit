import { fontUrl } from "./html-layer";
import type { HeadBox } from "./segment";
import { DESIGNS } from "./types";
import type { CaptionStyleId, EDL, Graphic } from "./types";

/**
 * Designed looks: motion-graphics templates (our own HTML + CSS, drawn by Chrome) layered around the person, who is
 * cut out of the frame by the matte (engine/segment.ts) so graphics can sit behind them.
 *
 *  depth   a giant word behind the head (the hook's key word, then each emphasis word)
 *  halo    a glowing ring behind the head; glass chips pop on key words and numbers in front
 *  studio  the background becomes a wine-red studio with a gold glow and film grain; a gold title above the head and
 *          glass cards in front
 *
 * The planner already picks the hook, emphasis words, labels and numbers (edl.graphics); each look draws the ones it
 * handles and leaves the rest (lists, end cards, the progress bar) to the caption layer.
 */

export { DESIGNS };
export type Design = (typeof DESIGNS)[number];

export const DESIGN_INFO: Record<Design, { label: string; blurb: string; caption: CaptionStyleId; matte: "moments" | "always"; handles: Graphic["type"][] }> = {
  // `handles`: graphics the look draws (or, like the progress bar, leaves out); the rest stay in the caption layer.
  depth: { label: "Depth word", blurb: "A giant word behind your head", caption: "bold", matte: "moments", handles: ["hook", "emphasis", "progress"] },
  halo: { label: "Halo", blurb: "A glowing ring behind you, words pop as you say them", caption: "neon", matte: "always", handles: ["hook", "emphasis", "callout", "number", "progress"] },
  studio: { label: "Studio", blurb: "A wine-red studio behind you, gold type and glass cards", caption: "karaoke", matte: "always", handles: ["hook", "emphasis", "callout", "number", "progress"] },
};

export interface Timed {
  text: string;
  start: number;
  end: number;
}

export interface DesignData {
  look: Design;
  layer: LayerName;
  W: number;
  H: number;
  duration: number;
  head: HeadBox;
  hook: Timed | null;
  /** Giant words (depth). */
  words: Timed[];
  /** Chips and cards (halo, studio). */
  chips: Array<Timed & { value?: string }>;
}

const STOP = new Set("the a an and or but to of in on for with my your i you we is are was this that it how what why when do did be so just at by from all get got me our its".split(" "));

/** The one word of a hook worth making giant: the whole hook if it's short, else its longest meaningful word. */
export function keyWord(text: string): string {
  const words = text
    .toUpperCase()
    .replace(/[^\p{L}\p{N}'’\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "";
  if (words.length <= 2 && words.join(" ").length <= 12) return words.join(" ");
  const meaningful = words.filter((w) => !STOP.has(w.toLowerCase()));
  return (meaningful.length ? meaningful : words).reduce((a, b) => (b.length > a.length ? b : a));
}

/** No two timed items on screen at once: each ends before the next begins. */
function sequence<T extends Timed>(items: T[]): T[] {
  const s = [...items].sort((a, b) => a.start - b.start);
  for (let i = 0; i + 1 < s.length; i++) s[i]!.end = Math.min(s[i]!.end, s[i + 1]!.start - 0.05);
  return s.filter((x) => x.end - x.start >= 0.5);
}

export function designData(edl: EDL, look: Design, head: HeadBox | null, layer: LayerName): DesignData {
  const g = edl.graphics ?? [];
  const hookG = g.find((x) => x.type === "hook" && x.text?.trim());
  const hook = hookG ? { text: hookG.text.trim(), start: hookG.start, end: Math.max(hookG.end, hookG.start + 1.4) } : null;
  const emphasis = g.filter((x) => x.type === "emphasis" && x.text?.trim()).map((x) => ({ text: x.text.trim().toUpperCase(), start: x.start, end: Math.max(x.end, x.start + 1) }));
  const words = look === "depth" ? sequence([...(hook && keyWord(hook.text) ? [{ text: keyWord(hook.text), start: hook.start, end: hook.end }] : []), ...emphasis]) : [];
  const chips =
    look === "depth"
      ? []
      : sequence(
          g
            .filter((x) => (x.type === "callout" || x.type === "number" || x.type === "emphasis") && (x.text?.trim() || x.value))
            .map((x) => ({ text: (x.text ?? "").trim(), ...(x.type === "number" && x.value ? { value: x.value } : {}), start: Math.max(x.start, hook ? hook.end + 0.1 : 0), end: Math.max(x.end, x.start + 1.2) })),
        );
  return { look, layer, W: edl.width, H: edl.height, duration: edl.duration, head: head ?? { x: 0.5, y: 0.3, w: 0.3 }, hook, words, chips };
}

/** Where a look needs the person cut out (seconds), or null for the whole video. */
export function matteRanges(d: DesignData): Array<[number, number]> | null {
  if (DESIGN_INFO[d.look].matte === "always") return null;
  return d.words.map((w) => [w.start, w.end + 0.35] as [number, number]);
}

export type LayerName = "bg" | "behind" | "front";

/**
 * One drawn layer. Chrome is the slow part (each captured frame costs ~0.1 s), so a layer is drawn only as much as it
 * changes: `timed` = every frame of the edit (pops and words; unchanged frames are reused), `loop` = one seamless
 * cycle that FFmpeg repeats (the halo ring), `still` = a single image (the studio set; FFmpeg adds the moving grain).
 */
export interface LayerSpec {
  name: LayerName;
  kind: "timed" | "loop" | "still";
  fps: number;
  /** Seconds drawn: the whole edit for timed layers, one cycle for loops. */
  seconds: number;
  /** Fade the layer in over the opening (loops and stills otherwise start at full strength). */
  fadeIn?: number;
  /** A whole new background: the person goes over it instead of over the footage. */
  opaque?: boolean;
}

/** The halo ring's cycle: one pulse and one turn of the highlight, so the loop has no seam. */
export const HALO_LOOP = 3;

export function layerPlan(d: DesignData, videoFps: number): LayerSpec[] {
  const timed = (name: LayerName): LayerSpec => ({ name, kind: "timed", fps: videoFps, seconds: d.duration });
  const extras = Boolean(d.hook || d.chips.length);
  if (d.look === "depth") return d.words.length ? [timed("behind")] : [];
  if (d.look === "halo") return [{ name: "behind", kind: "loop", fps: 15, seconds: HALO_LOOP, fadeIn: 0.6 }, ...(extras ? [timed("front")] : [])];
  return [{ name: "bg", kind: "still", fps: 1, seconds: 1, opaque: true }, ...(d.hook ? [timed("behind")] : []), ...(d.chips.length ? [timed("front")] : [])];
}

/** The page every look is drawn on. Data arrives through window.__init; window.__frame(t) draws moment t. */
export function designPage(): string {
  const face = (family: string, file: string, weight = 400) => `@font-face{font-family:'${family}';src:url('${fontUrl(file)}');font-weight:${weight};font-display:block}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${face("Anton", "Anton-Regular.ttf")}
${face("Poppins", "Poppins-SemiBold.ttf", 600)}
${face("Poppins", "Poppins-Bold.ttf", 700)}
${face("Poppins", "Poppins-ExtraBold.ttf", 800)}
${face("Poppins", "Poppins-Black.ttf", 900)}
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
#root{position:absolute;left:0;top:0;overflow:hidden}
#root>*{position:absolute;box-sizing:border-box}
#root *{box-sizing:border-box}
/* depth */
.shade{inset:0;opacity:0}
.big{left:0;width:100%;text-align:center;font-family:'Anton';line-height:.9;white-space:nowrap;opacity:0;transform-origin:50% 50%}
.big span{position:relative;display:inline-block;background:linear-gradient(180deg,#FFFCD0 0%,#FFE95A 42%,#F7C600 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 16px 34px rgba(0,0,0,.38))}
/* halo */
.glow{border-radius:50%;background:radial-gradient(circle,rgba(70,140,255,.5) 0%,rgba(40,100,255,.2) 42%,rgba(40,100,255,0) 70%);opacity:0}
.ring{border-radius:50%;border:11px solid #A9DCFF;box-shadow:0 0 22px 6px rgba(95,175,255,.95),0 0 84px 24px rgba(50,120,255,.62),inset 0 0 28px 7px rgba(95,175,255,.78);opacity:0}
.arc{border-radius:50%;background:conic-gradient(from 0deg,rgba(255,255,255,0) 0deg,rgba(255,255,255,.98) 22deg,rgba(220,240,255,0) 78deg);-webkit-mask:radial-gradient(circle closest-side,transparent calc(100% - 20px),#000 calc(100% - 15px),#000 calc(100% - 3px),transparent 100%);opacity:0}
.chip{left:50%;display:flex;align-items:center;gap:18px;padding:22px 44px;border-radius:999px;background:linear-gradient(135deg,rgba(24,46,104,.74),rgba(8,16,42,.62));border:2px solid rgba(150,205,255,.55);box-shadow:0 16px 46px rgba(0,0,0,.42),0 0 34px rgba(80,160,255,.38);color:#fff;font:700 54px 'Poppins';white-space:nowrap;opacity:0}
.chip *{position:relative}
.chip .dot{width:20px;height:20px;border-radius:50%;background:#86CCFF;box-shadow:0 0 16px #5AB0FF;flex:none}
.chip .num{font-weight:900;color:#A9DCFF}
.title{left:7%;width:86%;text-align:center;color:#fff;font:800 86px 'Poppins';line-height:1.04;letter-spacing:-.01em;text-shadow:0 0 26px rgba(95,175,255,.9),0 8px 32px rgba(0,0,0,.55);opacity:0}
/* studio */
.sbg{inset:0;background:radial-gradient(ellipse 95% 58% at 50% 36%,#8E1B3D 0%,#5C0F28 38%,#2C0713 72%,#140209 100%)}
.floor{left:-15%;width:130%;bottom:-8%;height:36%;background:radial-gradient(ellipse 58% 72% at 50% 100%,rgba(255,150,180,.24),rgba(255,150,180,0) 70%)}
.beam{top:-12%;height:130%;background:linear-gradient(90deg,rgba(255,225,235,0),rgba(255,225,235,.075),rgba(255,225,235,0))}
.orb{border-radius:50%;background:radial-gradient(circle,rgba(255,220,140,.98) 0%,rgba(245,178,70,.62) 32%,rgba(245,178,70,0) 70%);filter:blur(18px)}
.vig{inset:0;background:radial-gradient(ellipse 80% 72% at 50% 44%,rgba(0,0,0,0) 55%,rgba(0,0,0,.6) 100%)}
.gold{left:6%;width:88%;text-align:center;font-family:'Anton';line-height:.95;white-space:nowrap;opacity:0}
.gold span{position:relative;display:inline-block;background:linear-gradient(180deg,#FFF1C4 0%,#F6CF7A 45%,#D9982E 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 10px 26px rgba(0,0,0,.45))}
.card{left:50%;display:flex;align-items:center;gap:22px;padding:26px 46px;border-radius:32px;background:linear-gradient(135deg,rgba(74,12,32,.8),rgba(28,4,13,.68));border:1.5px solid rgba(246,207,122,.6);box-shadow:0 22px 64px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.4);color:#F6CF7A;font:800 62px 'Poppins';white-space:nowrap;opacity:0}
.card *{position:relative}
.card .num{font-weight:900;color:#FFE7A6}
.card .lbl{color:rgba(255,255,255,.88);font-weight:700}
</style></head><body><div id="root"></div><script>
var D, root, it = [];
function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; (parent || root).appendChild(e); return e; }
function clamp(x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, x)); }
var E = {
  out: function (t) { return 1 - Math.pow(1 - t, 3); },
  inOut: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  back: function (t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};
/* p: 0..1 over the entrance, q: 1..0 over the exit after end; null when off screen */
function life(t, s, e, inDur, outDur) { if (t < s - 1e-4 || t > e + outDur) return null; return { p: clamp((t - s) / inDur), q: 1 - clamp((t - e) / outDur) }; }
/* Largest font size (between minPx and maxPx) at which the text fits maxW. Full-width boxes measure their inner span. */
function fit(e, maxW, maxPx, minPx) {
  var m = e.classList.contains("big") || e.classList.contains("gold") ? e.firstElementChild : e;
  var width = function () { return m.getBoundingClientRect().width; };
  var lo = minPx, hi = maxPx; e.style.fontSize = hi + "px"; if (width() <= maxW) return hi;
  for (var k = 0; k < 18; k++) { var mid = (lo + hi) / 2; e.style.fontSize = mid + "px"; if (width() > maxW) hi = mid; else lo = mid; }
  e.style.fontSize = lo + "px"; return lo;
}
function r(x) { return Math.round(x * 1000) / 1000; }
function headPx() { return { x: D.head.x * D.W, y: D.head.y * D.H, w: D.head.w * D.W }; }

/* ---------------- depth: a giant word behind the head ---------------- */
function buildDepth() {
  var h = headPx();
  var shade = el("div", "shade");
  shade.style.background = "radial-gradient(ellipse 88% 36% at " + (D.head.x * 100) + "% " + (D.head.y * 100) + "%, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 72%)";
  it.push({ kind: "shade", el: shade });
  D.words.forEach(function (w) {
    var box = el("div", "big"); var span = el("span", "", box); span.textContent = w.text;
    var size = fit(box, D.W * 0.94, D.W * 0.44, D.W * 0.12);
    // Like a magazine cover: the word sits on the top of the head, which covers the lower middle of the letters.
    var headTop = D.head.top !== undefined ? D.head.top * D.H : h.y - h.w * 0.55;
    box.style.top = Math.max(D.H * 0.03, headTop + size * 0.08 - size * 0.45) + "px";
    it.push({ kind: "word", el: box, w: w });
  });
}
function frameDepth(t) {
  var key = [], shade = 0;
  it.forEach(function (x, i) {
    if (x.kind !== "word") return;
    var l = life(t, x.w.start, x.w.end, .45, .3);
    if (!l) { x.el.style.opacity = 0; return; }
    var p = E.out(l.p), o = p * l.q, s = 1.24 - .24 * p;
    x.el.style.opacity = o;
    x.el.style.transform = "translateY(" + r((1 - l.q) * -26) + "px) scale(" + r(s) + ")";
    x.el.style.letterSpacing = r(.07 * (1 - p) - .01) + "em";
    shade = Math.max(shade, o);
    key.push(i + ":" + r(o) + ":" + r(s));
  });
  it[0].el.style.opacity = r(shade * .9);
  return key.join("|");
}

/* ---------------- halo: a glowing ring behind the head, chips in front ---------------- */
function buildHalo() {
  var h = headPx();
  var R = Math.max(D.W * .2, Math.min(D.W * .36, h.w * .95));
  if (D.layer === "behind") {
    var glow = el("div", "glow"); var G = R * 1.9;
    glow.style.width = glow.style.height = (2 * G) + "px"; glow.style.left = (h.x - G) + "px"; glow.style.top = (h.y - G) + "px";
    var ring = el("div", "ring"); ring.style.width = ring.style.height = (2 * R) + "px"; ring.style.left = (h.x - R) + "px"; ring.style.top = (h.y - R) + "px";
    var arc = el("div", "arc"); arc.style.width = arc.style.height = (2 * R + 6) + "px"; arc.style.left = (h.x - R - 3) + "px"; arc.style.top = (h.y - R - 3) + "px";
    it.push({ kind: "glow", el: glow }, { kind: "ring", el: ring }, { kind: "arc", el: arc });
    return;
  }
  if (D.hook) {
    var title = el("div", "title"); title.textContent = D.hook.text;
    fit(title, D.W * .86, 92, 56); title.style.top = (D.H * .085) + "px";
    it.push({ kind: "title", el: title, w: D.hook });
  }
  D.chips.forEach(function (c) {
    var chip = el("div", "chip"); el("span", "dot", chip);
    if (c.value) { var n = el("span", "num", chip); n.textContent = c.value; }
    if (c.text) { var tx = el("span", "", chip); tx.textContent = c.text; }
    fit(chip, D.W * .86, 54, 34);
    chip.style.top = (D.H * .56) + "px";
    it.push({ kind: "chip", el: chip, w: c });
  });
}
function frameHalo(t) {
  var key = [];
  it.forEach(function (x, i) {
    if (x.kind === "glow" || x.kind === "ring" || x.kind === "arc") {
      // One 3-second cycle (a pulse and a full turn of the highlight), repeated by FFmpeg without a seam.
      var s = 1 + .014 * Math.sin(t * Math.PI * 2 / 3);
      x.el.style.opacity = x.kind === "glow" ? .95 : 1;
      x.el.style.transform = "scale(" + r(s) + ")" + (x.kind === "arc" ? " rotate(" + r((t * 120) % 360) + "deg)" : "");
      key.push(i + ":" + r(s) + ":" + r(t));
      return;
    }
    var l = life(t, x.w.start, x.w.end, x.kind === "title" ? .5 : .38, .26);
    if (!l) { x.el.style.opacity = 0; return; }
    var pb = E.back(l.p), o = E.out(l.p) * l.q;
    x.el.style.opacity = r(o);
    x.el.style.transform = x.kind === "chip"
      ? "translateX(-50%) translateY(" + r((1 - pb) * 46) + "px) scale(" + r(.55 + .45 * pb) + ")"
      : "translateY(" + r((1 - E.out(l.p)) * -30) + "px)";
    key.push(i + ":" + r(o) + ":" + r(pb));
  });
  return key.join("|");
}

/* ---------------- studio: a wine-red set behind the person ---------------- */
function buildStudio() {
  var h = headPx();
  if (D.layer !== "bg") return buildStudioType(h);
  el("div", "sbg");
  var beams = [];
  [[-.05, .32], [.42, .26], [.7, .3]].forEach(function (b, k) {
    var e = el("div", "beam"); e.style.left = (b[0] * D.W) + "px"; e.style.width = (b[1] * D.W) + "px"; beams.push({ el: e, k: k });
  });
  el("div", "floor");
  var orb = el("div", "orb"); var O = D.W * .34; orb.style.width = orb.style.height = (2 * O) + "px";
  el("div", "vig");
  // A still: the glow sits up and to the side of the head, the beams lean in. FFmpeg adds the moving grain.
  orb.style.left = (D.W * .74 - O) + "px"; orb.style.top = (D.H * .17 - O) + "px"; orb.style.opacity = .88;
  beams.forEach(function (b) { b.el.style.transform = "rotate(" + (15 + b.k * 2) + "deg)"; });
}
function buildStudioType(h) {
  // Behind the person: the gold title in the space above the head (the head may cover part of it, like a magazine
  // cover). In front: glass cards at chest height, where a moving head can't hide them.
  if (D.layer === "behind" && D.hook) {
    var headTop = D.head.top !== undefined ? D.head.top * D.H : h.y - h.w * .7;
    var band = Math.max(D.H * .05, headTop - D.H * .015);
    var gold = el("div", "gold"); var sp = el("span", "", gold); sp.textContent = D.hook.text.toUpperCase();
    var size = fit(gold, D.W * .88, Math.min(D.W * .16, Math.max(D.W * .09, band * .9)), D.W * .07);
    gold.style.top = Math.max(D.H * .035, band - size * 1.02) + "px";
    it.push({ kind: "gold", el: gold, w: D.hook });
  }
  if (D.layer === "front") {
    D.chips.forEach(function (c) {
      var card = el("div", "card");
      if (c.value) { var n = el("span", "num", card); n.textContent = c.value; }
      if (c.text) { var tx = el("span", c.value ? "lbl" : "", card); tx.textContent = c.text; }
      fit(card, D.W * .82, 62, 36);
      card.style.top = (D.H * .56) + "px";
      it.push({ kind: "card", el: card, w: c });
    });
  }
}
function frameStudio(t) {
  if (D.layer === "bg") return "still";
  var key = [];
  it.forEach(function (x, i) {
    var l = life(t, x.w.start, x.w.end, .5, .3);
    if (!l) { x.el.style.opacity = 0; return; }
    var p = E.out(l.p), pb = E.back(l.p), o = p * l.q;
    x.el.style.opacity = r(o);
    x.el.style.transform = x.kind === "card"
      ? "translateX(-50%) perspective(1200px) rotateX(" + r((1 - pb) * 28) + "deg) translateY(" + r((1 - pb) * 30) + "px)"
      : "translateY(" + r((1 - p) * 22) + "px) scale(" + r(1.08 - .08 * p) + ")";
    key.push(i + ":" + r(o));
  });
  return key.join("|");
}

window.__init = function (data) {
  D = data; root = document.getElementById("root");
  root.style.width = D.W + "px"; root.style.height = D.H + "px";
  document.body.style.width = D.W + "px"; document.body.style.height = D.H + "px";
  if (D.look === "depth") buildDepth(); else if (D.look === "halo") buildHalo(); else buildStudio();
};
window.__frame = function (t) {
  return D.look === "depth" ? frameDepth(t) : D.look === "halo" ? frameHalo(t) : frameStudio(t);
};
</script></body></html>`;
}

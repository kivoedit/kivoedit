import { EXIT, SIZE, WORD_STEP } from "./graphics-spec";

/**
 * The page every motion graphic is drawn on (engine/graphics-spec.ts works out where and when). Data arrives through
 * window.__init(spec), which can be called again with the next graphic; window.__frame(t) draws moment t (seconds since
 * the graphic starts) and returns a key of what it drew (the same key = the same picture, so the capture reuses the
 * frame before). No clocks or CSS transitions: every frame is computed from t, so renders are identical, and every
 * movement lands exactly on its resting value, so a held graphic is pixel-still and captured once.
 *
 * Each graphic is described as a small tree of elements (tag, style, children, attributes) and then built with the DOM:
 * text goes in as text nodes and styles through element.style, so nothing the user typed is ever parsed as HTML. Text
 * is fitted to its box by measuring it in the page, in the real font (the fonts are loaded before __init).
 *
 * Pure: no Node imports.
 */

const CSS = String.raw`
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
#root{position:absolute;left:0;top:0}
`;

const JS = String.raw`
var INK = "#111111", WHITE = "#FFFFFF", SVGNS = "http://www.w3.org/2000/svg";
var FONT = {
  poppins: '"KV Poppins", "KV Deva", sans-serif',
  anton: '"KV Anton", "KV Deva", sans-serif',
  bebas: '"KV Bebas", "KV Deva", sans-serif',
  marker: '"KV Marker", "KV Deva", sans-serif',
  bangers: '"KV Bangers", "KV Deva", sans-serif'
};
/* Style properties whose numbers have no unit (any other number is in px). */
var UNITLESS = { opacity: 1, fontWeight: 1, lineHeight: 1, zIndex: 1, flex: 1, flexGrow: 1, flexShrink: 1, order: 1, scale: 1, zoom: 1 };

function clamp01(x) { return Math.min(1, Math.max(0, x)); }
/* 0..1 across [a, b] seconds. */
function prog(t, a, b) { return clamp01((t - a) / Math.max(1e-6, b - a)); }
function mix(a, b, p) { return a + (b - a) * p; }
function easeOut(x) { return 1 - Math.pow(1 - clamp01(x), 3); }
function easeIn(x) { return Math.pow(clamp01(x), 3); }
function easeInOut(x) { var v = clamp01(x); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
/* A spring from 0 to 1 that overshoots about 7% once and lands exactly on 1 at x = 1. */
function spring01(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(2.5 * Math.PI * x) * Math.sqrt(1 - x); }
/* Scale up past 1 by peak over [0, t1], back to 1 by t2 (the libass graphics' two-step pop). */
function pop(t, from, peak, t1, t2) { return t <= 0 ? from : t < t1 ? mix(from, peak, easeOut(t / t1)) : t < t2 ? mix(peak, 1, easeInOut((t - t1) / (t2 - t1))) : 1; }
function fmtNum(n, p) {
  var fixed = n.toFixed(p.decimals);
  var out = p.commas ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals }) : fixed;
  return p.prefix + out + p.suffix;
}

/* ---------- the tree ---------- */

/* An element: tag, style (numbers in px unless unitless), children (elements or text), attributes. */
function E(tag, style, kids, attrs) { return { t: tag, s: style || null, k: kids || null, a: attrs || null }; }
function assign(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; if (b) for (k in b) o[k] = b[k]; return o; }
function abs(style) { return assign({ position: "absolute" }, style); }
function build(n, svg) {
  if (n == null || n === "") return null;
  if (typeof n === "string") return document.createTextNode(n);
  var inSvg = svg || n.t === "svg";
  var e = inSvg ? document.createElementNS(SVGNS, n.t) : document.createElement(n.t), k;
  if (n.a) for (k in n.a) e.setAttribute(k, String(n.a[k]));
  if (n.s) for (k in n.s) {
    var v = n.s[k];
    if (v == null || typeof v === "boolean" || v === "") continue;
    e.style[k] = typeof v === "number" && v !== 0 && !UNITLESS[k] ? v + "px" : ("" + v).trim();
  }
  if (n.k) for (var i = 0; i < n.k.length; i++) { var c = build(n.k[i], inSvg); if (c) e.appendChild(c); }
  return e;
}

/* ---------- text ---------- */

var measured = new Map();
/* The width of a line of text: an inline-block span off screen, on the page's body. */
function measure(text, family, size, weight, spacing) {
  var key = JSON.stringify([text, family, size, weight, spacing || ""]);
  var got = measured.get(key);
  if (got) return got;
  var node = document.createElement("span");
  node.style.fontFamily = family;
  node.style.display = "inline-block";
  node.style.position = "absolute";
  node.style.top = "-10000px";
  node.style.whiteSpace = "pre";
  node.style.fontSize = size + "px";
  node.style.fontWeight = String(weight);
  if (spacing) node.style.letterSpacing = spacing;
  node.innerText = text;
  document.body.appendChild(node);
  var r = node.getBoundingClientRect();
  document.body.removeChild(node);
  got = { width: r.width, height: r.height };
  measured.set(key, got);
  return got;
}
/* The largest size up to size at which every line fits in maxW (each line measured at 100 px, then scaled). */
function fit(lines, size, maxW, family, weight, spacing) {
  var best = size;
  for (var i = 0; i < lines.length; i++) {
    var text = lines[i];
    if (!text.trim()) continue;
    var w = measure(text, family, 100, weight, spacing ? spacing + "px" : "").width;
    var fs = (Math.max(10, maxW) / w) * 100;
    if (Number.isFinite(fs) && fs > 0) best = Math.min(best, fs);
  }
  return best;
}
/* Text with an outer outline (the stroke sits behind the fill) and a hard drop shadow, like libass draws. */
function ink(o) {
  var s = {
    fontFamily: o.family,
    fontWeight: o.weight != null ? o.weight : 400,
    fontSize: o.size,
    lineHeight: o.lineHeight ? o.lineHeight + "px" : 1.4,
    color: o.color,
    whiteSpace: "pre",
    fontKerning: "normal"
  };
  if (o.spacing) s.letterSpacing = o.spacing + "px";
  if (o.stroke) { s.WebkitTextStroke = o.stroke * 2 + "px " + (o.strokeColor != null ? o.strokeColor : "#000"); s.paintOrder = "stroke fill"; }
  if (o.shadow) s.textShadow = o.shadow + "px " + o.shadow + "px 0 " + (o.shadowColor != null ? o.shadowColor : "#000");
  return s;
}

/* ---------- pieces ---------- */

/* Opacity and shrink while a graphic leaves. */
function leaving(spec, t) {
  var dur = spec.end - spec.start;
  var q = easeIn(prog(t, dur - EXIT[spec.kind], dur));
  return { o: 1 - q, k: mix(1, 0.92, q) };
}
/* A full-width row whose transforms pivot on (spec.x, its top). */
function Row(top, kids, transform, origin, opacity, style) {
  return E("div", assign(abs({ left: 0, right: 0, top: top, display: "flex", flexDirection: "column", alignItems: "center", transform: transform, transformOrigin: origin != null ? origin : "50% 0%", opacity: opacity != null ? opacity : 1 }), style), kids);
}
/* Words that pop in one after another (box and comic hooks); from is the first word's index. */
function Words(text, t, from, rise) {
  var words = text.split(" ");
  return words.map(function (w, i) {
    var a = (from + i) * WORD_STEP;
    var p = prog(t, a, a + 0.22);
    return E("span", { display: "inline-block", opacity: easeOut(prog(t, a, a + 0.07)), transform: "translateY(" + mix(rise, 0, easeOut(p)) + "px) scale(" + mix(0.6, 1, spring01(p)) + ")", transformOrigin: "50% 70%" }, [w, i < words.length - 1 ? " " : ""]);
  });
}
/* The largest width of these lines at this size. */
function widest(lines, family, size, spacing) {
  var w = 0;
  for (var i = 0; i < lines.length; i++) w = Math.max(w, measure(lines[i], family, size, "400", spacing).width);
  return w;
}

/* ---------- the graphics ---------- */

function BoxHook(spec, t) {
  var s = spec.s, lines = spec.lines, accent = spec.accent;
  var size = fit(lines, SIZE.hook * s, spec.W * 0.9 - 56 * s, FONT.poppins, "900");
  var out = leaving(spec, t);
  var scale = pop(t, 0.72, 1.04, 0.17, 0.26) * out.k;
  var first = 0;
  var rows = lines.map(function (line, i) {
    var from = first;
    first += line.split(" ").length;
    var a = from * WORD_STEP;
    var p = prog(t, a - 0.02, a + 0.2);
    return E("div", assign(ink({ size: size, family: FONT.poppins, weight: 900, color: INK }), {
      background: accent,
      borderRadius: 16 * s,
      padding: "0 " + 26 * s + "px",
      marginTop: i ? -6 * s : 0,
      boxShadow: "0 " + 10 * s + "px " + 26 * s + "px rgba(0,0,0,.28)",
      opacity: easeOut(prog(t, a - 0.02, a + 0.05)),
      transform: "scale(" + mix(0.82, 1, spring01(p)) + ")"
    }), Words(line, t, from, 16 * s));
  });
  return Row(spec.y - 10 * s, rows, "rotate(-2deg) scale(" + scale + ")", null, out.o);
}

function PosterHook(spec, t) {
  var s = spec.s, lines = spec.lines, accent = spec.accent;
  var size = fit(lines, spec.size != null ? spec.size : 120 * s, spec.W * 0.92, FONT.anton, "400");
  var out = leaving(spec, t);
  var kickerH = spec.kicker ? 92 * s : 0;
  var lead = spec.kicker ? 0.12 : 0;
  var lineH = spec.lineH != null ? spec.lineH : size * 1.4;
  var kp = prog(t, 0, 0.16);
  var kids = [];
  if (spec.kicker) kids.push(Row(spec.y, [E("div", ink({ size: SIZE.kicker * s, family: FONT.poppins, weight: 800, color: WHITE, stroke: 4 * s, shadow: 4 * s }), [spec.kicker])], "translateY(" + mix(14 * s, 0, easeOut(kp)) + "px) rotate(-3deg)", null, kp));
  lines.forEach(function (line, i) {
    var at = lead + i * 0.14;
    if (t < at) return;
    kids.push(Row(spec.y + kickerH + i * lineH, [E("div", ink({ size: size, family: FONT.anton, color: accent, stroke: 7 * s, shadow: 7 * s, lineHeight: size * 1.50537109375 }), [line])], "scale(" + pop(t - at, 0.72, 1.06, 0.15, 0.24) + ")", "50% 50%", prog(t, at, at + 0.05)));
  });
  return E("div", abs({ inset: 0, opacity: out.o, transform: "scale(" + out.k + ")", transformOrigin: spec.x + "px " + spec.y + "px" }), kids);
}

function CinemaHook(spec, t) {
  var s = spec.s, lines = spec.lines;
  var dur = spec.end - spec.start;
  var size = fit(lines, SIZE.cinema * s, spec.W * 0.88, FONT.bebas, "400", 9 * s);
  var fadeIn = easeOut(prog(t, 0, 0.32));
  var fadeOut = 1 - prog(t, dur - EXIT.cinema, dur);
  var scale = mix(0.96, 1.03, prog(t, 0, dur));
  var text = E("div", assign(ink({ size: size, family: FONT.bebas, color: WHITE, shadow: 3 * s, shadowColor: "rgba(0,0,0,.85)", spacing: mix(14 * s, 9 * s, fadeIn), lineHeight: size * 1.2 }), { textAlign: "center" }), [lines.join("\n")]);
  return Row(spec.y, [text], "scale(" + scale + ")", null, fadeIn * fadeOut, { filter: fadeIn < 1 ? "blur(" + (1 - fadeIn) * 8 * s + "px)" : undefined });
}

function MarkerHook(spec, t) {
  var s = spec.s, lines = spec.lines, accent = spec.accent;
  var size = fit(lines, SIZE.marker * s, spec.W * 0.9, FONT.marker, "400");
  var wide = widest(lines, FONT.marker, size, "");
  var out = leaving(spec, t);
  var lineH = size * 1.4267578125;
  var w = Math.min(wide * 0.92, spec.W * 0.82);
  var len = w * 1.04;
  var draw = easeInOut(prog(t, 0.24, 0.58));
  var text = E("div", assign(ink({ size: size, family: FONT.marker, color: WHITE, stroke: 4 * s, shadow: 5 * s, lineHeight: lineH }), { textAlign: "center" }), [lines.join("\n")]);
  var line = E("path", null, null, { d: "M 0 " + 20 * s + " C " + w * 0.3 + " " + 8 * s + ", " + w * 0.62 + " " + 30 * s + ", " + w + " " + 12 * s, fill: "none", stroke: accent, "stroke-width": 11 * s, "stroke-linecap": "round", "stroke-dasharray": len, "stroke-dashoffset": len * (1 - draw) });
  var svg = E("svg", { marginTop: -14 * s, overflow: "visible" }, [line], { width: w + 20 * s, height: 34 * s, viewBox: -10 * s + " 0 " + (w + 20 * s) + " " + 34 * s });
  return Row(spec.y, [text, svg], "rotate(-4deg) scale(" + pop(t, 0.7, 1.06, 0.18, 0.28) * out.k + ")", null, out.o);
}

/* A comic-book burst: n spikes around an ellipse w x h. */
function burstPath(w, h, n) {
  var pts = [];
  for (var i = 0; i < n * 2; i++) {
    var a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    var r = i % 2 ? 0.78 : 1;
    // A little irregular, like it was cut by hand (fixed per spike, so every frame is the same shape).
    var j = i % 2 ? 1 : 1 + 0.07 * Math.sin(i * 2.7);
    pts.push(((Math.cos(a) * r * j * w) / 2).toFixed(1) + "," + ((Math.sin(a) * r * j * h) / 2).toFixed(1));
  }
  return "M " + pts.join(" L ") + " Z";
}

function ComicHook(spec, t) {
  var s = spec.s, lines = spec.lines, accent = spec.accent;
  var size = fit(lines, SIZE.comic * s, spec.W * 0.84, FONT.bangers, "400", 2 * s);
  var wide = widest(lines, FONT.bangers, size, 2 * s + "px");
  var out = leaving(spec, t);
  var lineH = size * 1.064;
  var textH = lines.length * lineH;
  var bw = Math.min(spec.W * 0.98, wide * 1.32 + 80 * s);
  var bh = textH * 1.55 + 60 * s;
  var bp = prog(t, 0, 0.22);
  var first = 0;
  var burst = E("svg", abs({ left: spec.x - bw / 2, top: spec.y + textH / 2 - bh / 2, overflow: "visible", transform: "rotate(" + mix(-14, -3, easeOut(bp)) + "deg) scale(" + spring01(bp) + ")" }),
    [E("path", null, null, { d: burstPath(bw - 12 * s, bh - 12 * s, 14), fill: WHITE, stroke: "#000", "stroke-width": 6 * s, "stroke-linejoin": "round" })],
    { width: bw, height: bh, viewBox: -bw / 2 + " " + -bh / 2 + " " + bw + " " + bh });
  var rows = lines.map(function (line) {
    var from = first;
    first += line.split(" ").length;
    return E("div", ink({ size: size, family: FONT.bangers, color: accent, stroke: 8 * s, shadow: 7 * s, spacing: 2 * s, lineHeight: lineH }), Words(line, t, from, 0));
  });
  return E("div", abs({ inset: 0, opacity: out.o, transform: "scale(" + out.k + ")", transformOrigin: spec.x + "px " + (spec.y + textH / 2) + "px" }), [burst, Row(spec.y, rows, "rotate(-3deg) scale(" + pop(t, 0.4, 1.15, 0.14, 0.24) + ")", "50% 50%")]);
}

function IntroTitle(spec, t) {
  var s = spec.s, lines = spec.lines;
  var size = fit(lines, spec.size != null ? spec.size : 200 * s, spec.W * 0.9, FONT.anton, "400", 2 * s);
  var b = spec.block != null ? spec.block : { kickerH: 0, barGap: 30 * s, barH: 12 * s, barW: spec.W * 0.34 };
  var lineH = spec.lineH != null ? spec.lineH : size * 0.94;
  var out = leaving(spec, t);
  var veil = "rgba(0,0,0,.69)";
  var kids = [];
  if (spec.kicker) kids.push(Row(spec.y + b.kickerH / 2, [E("div", ink({ size: SIZE.introKicker * s, family: FONT.poppins, weight: 800, color: WHITE, spacing: 8 * s, stroke: 3 * s, strokeColor: veil, shadow: 4 * s, shadowColor: veil }), [spec.kicker])], "translateY(-50%)", null, prog(t, 0.15, 0.28)));
  lines.forEach(function (line, i) {
    var a = t - i * 0.07;
    if (a < 0) return;
    var scale = a < 0.09 ? mix(2.5, 0.94, easeOut(a / 0.09)) : a < 0.17 ? mix(0.94, 1, easeOut((a - 0.09) / 0.08)) : 1;
    var rot = a < 0.17 ? 0 : a < 0.215 ? mix(0, 2, (a - 0.17) / 0.045) : a < 0.26 ? mix(2, -1.5, (a - 0.215) / 0.045) : a < 0.3 ? mix(-1.5, 0, (a - 0.26) / 0.04) : 0;
    kids.push(Row(spec.y + b.kickerH + i * lineH + lineH / 2, [E("div", ink({ size: size, family: FONT.anton, color: WHITE, spacing: 2 * s, stroke: 4 * s, strokeColor: veil, shadow: 8 * s, shadowColor: "rgba(0,0,0,.75)", lineHeight: size * 1.2 }), [line])], "translateY(-50%) scale(" + scale + ") rotate(" + rot + "deg) skewX(-4.57deg)", "50% 50%", prog(a, 0, 0.09)));
  });
  kids.push(E("div", abs({
    left: spec.x - b.barW / 2,
    top: spec.y + b.kickerH + lines.length * lineH + b.barGap,
    width: b.barW,
    height: b.barH,
    borderRadius: b.barH / 2,
    background: spec.bar,
    boxShadow: "0 0 " + 16 * s + "px " + spec.bar,
    transform: "scaleX(" + easeOut(prog(t, 0.15, 0.33)) + ")"
  })));
  return E("div", abs({ inset: 0, opacity: out.o }), kids);
}

function Callout(spec, t) {
  var s = spec.s, accent = spec.accent;
  var text = spec.lines[0] != null ? spec.lines[0] : "";
  var size = fit([text], SIZE.callout * s, spec.W - spec.x - 90 * s, FONT.poppins, "900");
  var dur = spec.end - spec.start;
  var grow = easeOut(prog(t, 0, 0.14)) * (1 - easeIn(prog(t, dur - 0.08, dur)));
  var wipe = easeOut(prog(t, 0.08, 0.4)) * (1 - easeIn(prog(t, dur - EXIT.callout, dur - 0.04)));
  var boxTop = spec.y - 18 * s;
  var boxH = size * 1.4 + 36 * s;
  return [
    E("div", abs({ left: spec.x - 36 * s, top: boxTop, width: 16 * s, height: boxH, borderRadius: 5 * s, background: accent, transform: "scaleY(" + grow + ")", transformOrigin: "50% 0%" })),
    E("div", abs({ left: spec.x - 18 * s, top: boxTop, clipPath: "inset(-20% " + (1 - wipe) * 100 + "% -20% 0)", transform: "translateX(" + mix(-48 * s, 0, wipe) + "px)" }), [
      E("div", assign(ink({ size: size, family: FONT.poppins, weight: 900, color: INK }), { background: WHITE, padding: 18 * s + "px " + 22 * s + "px", borderRadius: 10 * s, boxShadow: "0 " + 8 * s + "px " + 22 * s + "px rgba(0,0,0,.22)" }), [text])
    ])
  ];
}

function NumberCount(spec, t) {
  var s = spec.s, accent = spec.accent, num = spec.num;
  var size = fit([fmtNum(num.n, num)], SIZE.number * s, spec.W * 0.9, FONT.poppins, "900");
  var labelSize = fit([spec.label != null ? spec.label : ""], SIZE.label * s, spec.W * 0.86, FONT.poppins, "900");
  var out = leaving(spec, t);
  var counted = t >= num.count ? num.n : num.n * easeOut(t / Math.max(0.01, num.count));
  var a = t - num.count;
  var land = a < 0 ? 1 : a < 0.11 ? mix(1, 1.14, easeOut(a / 0.11)) : a < 0.24 ? mix(1.14, 1, easeInOut((a - 0.11) / 0.13)) : 1;
  var enter = mix(0.8, 1, easeOut(prog(t, 0, 0.2)));
  var la = num.count * 0.6;
  var lp = easeOut(prog(t, la, la + 0.22));
  var kids = [Row(spec.y, [E("div", assign(ink({ size: size, family: FONT.poppins, weight: 900, color: accent, stroke: 9 * s, shadow: 6 * s, shadowColor: "rgba(0,0,0,.62)" }), { fontVariantNumeric: "tabular-nums" }), [fmtNum(counted, num)])], "translateY(-50%) scale(" + enter * land + ")", "50% 50%", prog(t, 0, 0.08))];
  if (spec.label && t >= la) kids.push(Row(spec.y + 170 * s, [E("div", assign(ink({ size: labelSize, family: FONT.poppins, weight: 900, color: WHITE }), { background: "rgba(0,0,0,.81)", padding: 12 * s + "px " + 22 * s + "px", borderRadius: 12 * s }), [spec.label])], "translateY(calc(-50% + " + mix(30 * s, 0, lp) + "px))", null, prog(t, la, la + 0.16)));
  return E("div", abs({ inset: 0, opacity: out.o, transform: "scale(" + out.k + ")", transformOrigin: spec.x + "px " + spec.y + "px" }), kids);
}

function List(spec, t) {
  var s = spec.s, accent = spec.accent;
  var items = spec.items != null ? spec.items : [];
  var size = SIZE.list * s;
  var textX = spec.x + 92 * s;
  var itemSize = fit(items, size, spec.W - textX - 60 * s, FONT.poppins, "900");
  var titleSize = fit([spec.title != null ? spec.title : ""], SIZE.title * s, spec.W - spec.x - 60 * s, FONT.poppins, "900");
  var out = leaving(spec, t);
  var first = spec.y + (spec.title ? 110 * s : 0);
  var gap = spec.gap != null ? spec.gap : 0.4;
  var tp = easeOut(prog(t, 0, 0.18));
  function box(bg) { return { background: bg, padding: 10 * s + "px " + 15 * s + "px", borderRadius: 10 * s, boxShadow: "0 " + 6 * s + "px " + 16 * s + "px rgba(0,0,0,.2)" }; }
  var kids = [];
  if (spec.title) kids.push(E("div", abs({ left: spec.x, top: spec.y, opacity: tp, transform: "translateX(" + mix(-24 * s, 0, tp) + "px)" }), [E("div", ink({ size: titleSize, family: FONT.poppins, weight: 900, color: WHITE, stroke: 7 * s, shadow: 3 * s }), [spec.title])]));
  items.forEach(function (item, i) {
    var at = 0.3 + i * gap;
    if (t < at) return;
    var bp = prog(t, at, at + 0.22);
    var wipe = easeOut(prog(t, at + 0.06, at + 0.34));
    var top = first + i * 104 * s;
    kids.push(E("div", null, [
      E("div", abs({ left: spec.x - 15 * s, top: top - 10 * s, opacity: easeOut(prog(t, at, at + 0.06)), transform: "scale(" + mix(0.5, 1, spring01(bp)) + ")", transformOrigin: "50% 50%" }), [
        E("div", assign(assign(ink({ size: size, family: FONT.poppins, weight: 900, color: INK }), box(accent)), { minWidth: size * 0.9, textAlign: "center" }), [String(i + 1)])
      ]),
      E("div", abs({ left: textX - 15 * s, top: top - 10 * s, clipPath: "inset(-30% " + (1 - wipe) * 100 + "% -30% 0)", transform: "translateX(" + mix(-60 * s, 0, wipe) + "px)" }), [
        E("div", assign(ink({ size: itemSize, family: FONT.poppins, weight: 900, color: INK, lineHeight: size * 1.4 }), box(WHITE)), [item])
      ])
    ]));
  });
  return E("div", abs({ inset: 0, opacity: out.o }), kids);
}

function Emphasis(spec, t) {
  var s = spec.s, accent = spec.accent;
  var text = spec.lines[0] != null ? spec.lines[0] : "";
  var size = fit([text], SIZE.emphasis * s, spec.W * 0.9, FONT.poppins, "900");
  var out = leaving(spec, t);
  var scale = t < 0.11 ? mix(0.4, 1.18, easeOut(t / 0.11)) : t < 0.22 ? mix(1.18, 1, easeInOut((t - 0.11) / 0.11)) : 1;
  var rot = t < 0.22 ? 0 : t < 0.28 ? mix(0, 6, (t - 0.22) / 0.06) : t < 0.34 ? mix(6, -5, (t - 0.28) / 0.06) : t < 0.4 ? mix(-5, 0, (t - 0.34) / 0.06) : 0;
  var ring = prog(t, 0.04, 0.36);
  var r = size * mix(0.55, 1.15, easeOut(ring));
  var kids = [];
  if (ring > 0 && ring < 1) kids.push(E("div", abs({ left: spec.x - r, top: spec.y - r * 0.62, width: r * 2, height: r * 1.24, borderRadius: "50%", border: Math.max(2, 10 * s * (1 - ring)) + "px solid " + accent, opacity: 0.85 * (1 - ring) })));
  kids.push(Row(spec.y, [E("div", ink({ size: size, family: FONT.poppins, weight: 900, color: WHITE, stroke: 12 * s, strokeColor: accent, shadow: 8 * s, shadowColor: "rgba(0,0,0,.69)" }), [text])], "translateY(-50%) scale(" + scale + ") rotate(" + rot + "deg)", "50% 50%"));
  return E("div", abs({ inset: 0, opacity: out.o, transform: "scale(" + out.k + ")", transformOrigin: spec.x + "px " + spec.y + "px" }), kids);
}

function Cta(spec, t) {
  var s = spec.s, accent = spec.accent;
  var text = spec.lines[0] != null ? spec.lines[0] : "";
  var size = fit([text], SIZE.cta * s, spec.W * 0.86 - 68 * s, FONT.poppins, "900");
  var out = leaving(spec, t);
  var pulse = 1 + 0.05 * Math.sin(Math.PI * prog(t, 1.1, 1.5));
  return E("div", abs({ left: 0, right: 0, bottom: spec.H - spec.y, display: "flex", justifyContent: "center", opacity: prog(t, 0, 0.08) * out.o, transform: "scale(" + pop(t, 0.6, 1.06, 0.18, 0.28) * pulse * out.k + ")", transformOrigin: "50% 100%" }), [
    E("div", assign(ink({ size: size, family: FONT.poppins, weight: 900, color: INK }), { background: accent, padding: 16 * s + "px " + 34 * s + "px", borderRadius: 999, boxShadow: "inset 0 " + 3 * s + "px 0 rgba(255,255,255,.35), 0 " + 10 * s + "px " + 26 * s + "px rgba(0,0,0,.3)" }), [text])
  ]);
}

var KINDS = { box: BoxHook, poster: PosterHook, cinema: CinemaHook, marker: MarkerHook, comic: ComicHook, intro: IntroTitle, callout: Callout, number: NumberCount, list: List, emphasis: Emphasis, cta: Cta };

/* One graphic at t seconds since it starts, at the edit's full size, on a transparent background. */
function graphic(spec, t) {
  if (t < 0 || t > spec.end - spec.start + 1e-3) return null;
  var kind = KINDS[spec.kind];
  if (!kind) return null;
  var kids = kind(spec, t);
  return E("div", { position: "absolute", left: 0, top: 0, width: spec.W, height: spec.H, pointerEvents: "none" }, Array.isArray(kids) ? kids : [kids]);
}

var SPEC = null, root = null, drawn = null;
window.__init = function (spec) {
  SPEC = spec; root = document.getElementById("root");
  root.textContent = ""; drawn = null;
};
window.__frame = function (t) {
  var tree = SPEC ? graphic(SPEC, t) : null;
  var key = tree ? JSON.stringify(tree) : "empty";
  if (key !== drawn) {
    root.textContent = "";
    var node = tree ? build(tree, false) : null;
    if (node) root.appendChild(node);
    drawn = key;
  }
  return key;
};
`;

const DEVA_RANGE = "U+0900-097F,U+1CD0-1CFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF";

/** The bundled fonts the graphics draw with, under their own names (Hindi falls back to Noto Sans Devanagari). */
const FACES: Array<[family: string, file: string, weight: string, range?: string]> = [
  ["KV Poppins", "Poppins-Black.ttf", "900"],
  ["KV Poppins", "Poppins-ExtraBold.ttf", "800"],
  ["KV Anton", "Anton-Regular.ttf", "400"],
  ["KV Bebas", "BebasNeue-Regular.ttf", "400"],
  ["KV Marker", "PermanentMarker-Regular.ttf", "400"],
  ["KV Bangers", "Bangers-Regular.ttf", "400"],
  ["KV Deva", "NotoSansDevanagari-Variable.ttf", "100 900", DEVA_RANGE],
];

/** The page's HTML. `fontUrl` turns a bundled font's file name into a link the page can load. Pure: no Node imports. */
export function graphicsPage(fontUrl: (file: string) => string): string {
  const faces = FACES.map(([family, file, weight, range]) => `@font-face{font-family:"${family}";src:url("${fontUrl(file)}");font-weight:${weight};font-display:block${range ? `;unicode-range:${range}` : ""}}`).join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${faces}
${CSS}
</style></head><body><div id="root"></div><script>
var SIZE = ${JSON.stringify(SIZE)}, EXIT = ${JSON.stringify(EXIT)}, WORD_STEP = ${JSON.stringify(WORD_STEP)};
${JS}</script></body></html>`;
}

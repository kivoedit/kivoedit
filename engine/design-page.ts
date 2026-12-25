/**
 * The page every designed look is drawn on (engine/design.ts has the data). Data arrives through window.__init (which
 * can be called again with new data); window.__frame(t) draws moment t and returns a short key of what it drew (same
 * key = same picture, so the capture reuses the last frame). No clocks or CSS transitions: every frame is computed
 * from t, so renders are identical.
 *
 * Parts: "beats" = the beats (the render draws each beat on its own, its times starting at 0), "set" = one section's
 * background (a still), "loop" = one seamless cycle of a section's loop (Glass's ribbon), and the stills a style draws
 * once ("glow", "backdrop", "shade"). window.__bounds() says which rows the drawing uses, so the capture can skip the
 * rest.
 *
 * Pure: no Node imports; the page runs in Chrome (engine/html-layer.ts).
 */

import { CHROME_CSS, CHROME_JS } from "./looks/chrome-page";
import { POSTER_CSS, POSTER_JS } from "./looks/poster-page";
import { NOTEBOOK_CSS, NOTEBOOK_JS } from "./looks/notebook-page";
import { GILDED_CSS, GILDED_JS } from "./looks/gilded-page";
import { VELVET_CSS, VELVET_JS } from "./looks/velvet-page";
import { GLASS_CSS, GLASS_JS } from "./looks/glass-page";
import { PULSE_CSS, PULSE_JS } from "./looks/pulse-page";
import { ARCHIVE_CSS, ARCHIVE_JS } from "./looks/archive-page";

const CSS = String.raw`
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
#root{position:absolute;left:0;top:0;overflow:hidden}
#root>*{position:absolute;box-sizing:border-box}
#root *{box-sizing:border-box;text-wrap-style:balance}
.w{display:inline-block}
svg{display:block;overflow:visible}
.ic svg,.ck svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.spark svg{width:100%;height:100%;fill:currentColor}
.badge{flex:none;min-width:1.55em;height:1.55em;padding:0 .28em;border-radius:.38em;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:1.15em;line-height:1}
.scrim{position:absolute;left:-14%;right:-14%;top:-46%;bottom:-46%;z-index:-1;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.6),rgba(0,0,0,.34) 55%,rgba(0,0,0,0))}
.shade{left:0;top:0;width:100%;height:100%}

/* Headline: a giant word behind the head on every phrase, the phrase's other words in thin type over it. One accent,
   a hot orange-red that reads on a bright wall as well as a dark room. */
.hl-big{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.9;white-space:nowrap}
.hl-big span{display:inline-block}
.hl-big .f{-webkit-background-clip:text;background-clip:text;color:transparent;background-repeat:no-repeat;background-position:0 100%;background-size:100% 100%;filter:drop-shadow(0 .012em 0 rgba(80,14,0,.5)) drop-shadow(0 .05em .09em rgba(0,0,0,.34))}
.hl-big.v0 .f,.hl-big.v2 .f{background-image:linear-gradient(180deg,#FF8150 0%,#FF5222 50%,#EC3A0C 100%)}
.hl-big.v1 .f,.hl-big.v3 .f{background-image:linear-gradient(180deg,#FF6A3A 0%,#FF4A1A 50%,#E0300A 100%)}
.hl-big .o{position:absolute;left:0;top:0;width:100%;color:transparent}
.hl-echo{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:1;white-space:nowrap;letter-spacing:.16em}
.hl-echo span{display:inline-block;padding-left:.16em;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.4))}
.hl-thin{left:7%;width:86%;text-align:center;font-family:'Inter','Noto Sans Devanagari';font-weight:300;letter-spacing:.26em;text-transform:uppercase;color:#fff;line-height:1.2;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.55),0 2px 10px rgba(0,0,0,.4),0 3px 22px rgba(0,0,0,.45)}
.hl-thin>span{display:inline-block;padding-left:.26em}
.hl-thin.two{white-space:normal;text-wrap:balance}
.hl-thin .k{font-weight:600;color:#FF7347}
.hl-thin .w{display:inline-block}

`;

const JS = String.raw`
var D, root, U = 1, G = { shadeO: 0 }, items = [];
var SVGNS = "http://www.w3.org/2000/svg";
function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; (parent || root).appendChild(e); return e; }
function clamp(x, a, b) { if (a === undefined) a = 0; if (b === undefined) b = 1; return Math.min(b, Math.max(a, x)); }
var E = {
  out: function (t) { return 1 - Math.pow(1 - t, 3); },
  out5: function (t) { return 1 - Math.pow(1 - t, 5); },
  inOut: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  back: function (t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  backS: function (t) { var c1 = 1.05, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};
/* p: 0..1 over the entrance, q: 1..0 over the exit after end, t: seconds since start; null when off screen */
function life(t, s, e, inDur, outDur) { if (t < s - 1e-4 || t > e + outDur) return null; return { p: clamp((t - s) / inDur), q: 1 - clamp((t - e) / outDur), t: t - s }; }
function r3(x) { return Math.round(x * 1000) / 1000; }
function rnd(seed) { var x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function show(e, o) { e.style.visibility = o > 0.002 ? "visible" : "hidden"; e.style.opacity = o; }
function hide(e) { e.style.visibility = "hidden"; e.style.opacity = 0; }
function icon(name) { var d = D.icons && D.icons[name]; return d ? '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>' : ""; }
function svgEl(tag, attrs, parent) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }


/* ---------- measuring ---------- */
function fit(e, maxW, maxPx, minPx, m) {
  m = m || e;
  var w = function () { return m.getBoundingClientRect().width; };
  e.style.fontSize = maxPx + "px"; if (w() <= maxW) return maxPx;
  var lo = minPx, hi = maxPx;
  for (var k = 0; k < 16; k++) { var mid = (lo + hi) / 2; e.style.fontSize = mid + "px"; if (w() > maxW) hi = mid; else lo = mid; }
  e.style.fontSize = lo + "px"; return lo;
}
/* Largest size at which m wraps to at most n lines and e stays within maxW. */
function fitLines(e, m, n, maxW, maxPx, minPx) {
  var ok = function (px) {
    e.style.fontSize = px + "px";
    var lh = parseFloat(getComputedStyle(m).lineHeight) || px * 1.15;
    return m.getBoundingClientRect().height <= lh * n + 2 && e.getBoundingClientRect().width <= maxW + 1;
  };
  if (ok(maxPx)) return maxPx;
  var lo = minPx, hi = maxPx;
  for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  e.style.fontSize = lo + "px"; return lo;
}
/* Headings: one line, or two when the room is tall enough for a clearly bigger title. */
function fitHeading(e, m, maxW, maxPx, minPx, bandH) {
  var one = fit(e, maxW, maxPx, minPx, m), oneFits = m.getBoundingClientRect().width <= maxW + 1;
  e.style.whiteSpace = "normal"; m.style.whiteSpace = "normal"; m.style.maxWidth = maxW + "px"; m.style.setProperty("text-wrap", "balance");
  var ok = function (px) {
    e.style.fontSize = px + "px";
    var r = m.getBoundingClientRect(), lh = parseFloat(getComputedStyle(m).lineHeight) || px * 1.1;
    return r.height <= Math.min(lh * 2.6, bandH * 1.08) && r.width <= maxW + 1;
  };
  var two = 0, lo = minPx, hi = maxPx * 1.2;
  if (ok(lo)) { two = lo; for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2; if (ok(mid)) { two = mid; lo = mid; } else hi = mid; } }
  if (oneFits && !(two > one * 1.3)) { e.style.whiteSpace = ""; m.style.whiteSpace = ""; m.style.maxWidth = ""; m.style.removeProperty("text-wrap"); e.style.fontSize = one + "px"; return { px: one, lines: 1 }; }
  e.style.fontSize = (two || minPx) + "px";
  return { px: two || minPx, lines: 2 };
}
function words(c, text, accent, cls) {
  c.innerHTML = "";
  var parts = String(text).split(/\s+/).filter(Boolean);
  var key = accent ? accent.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "") : "";
  var done = false;
  parts.forEach(function (w, i) {
    var s = document.createElement("span"); s.className = "w";
    if (key && !done && w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "") === key) { s.className += " " + (cls || "hl"); done = true; }
    s.textContent = w; c.appendChild(s);
    if (i < parts.length - 1) c.appendChild(document.createTextNode(" "));
  });
}
function headGeo() {
  var x = D.head.x * D.W, y = D.head.y * D.H, w = D.head.w * D.W;
  var top = D.head.top !== undefined && D.head.top !== null ? D.head.top * D.H : y - w * .62;
  // On a close-up the head runs past the band the matte measured it from: the chin is at least ~1.15 head widths down.
  return { x: x, y: y, w: w, top: top, chin: Math.min(D.H * .55, Math.max(y + w * .62, top + w * 1.15)) };
}
/* The rows graphics in front of the person may use: below the chin and clear of the captions. */
function zone() {
  var H = D.H, g = G.head, c = D.captions, m = H * .014;
  // The floor keeps clear of the app's own buttons and caption at the bottom of a vertical video.
  var low = Math.max(g.chin + H * .03, H * .4), floor = H * (D.W > D.H ? .9 : .76);
  if (!c) return { top: low, bottom: floor };
  if (c.top >= .5) return { top: low, bottom: Math.max(low + H * .1, c.top * H - m) };
  if (c.bottom <= .35) return { top: Math.max(low, c.bottom * H + m), bottom: floor };
  var a = { top: low, bottom: c.top * H - m }, b = { top: c.bottom * H + m, bottom: floor };
  return a.bottom - a.top >= b.bottom - b.top ? a : b;
}
/* Where a front beat goes: above the head when there's room, on the chest, beside the shoulders, or down one side. */
function place(e, slot) {
  var r = e.getBoundingClientRect(), w = r.width, h = r.height, g = G.head, W = D.W, H = D.H, Z = zone(), x, y;
  // Above the head only if it fits there without touching the head; otherwise on the chest.
  if (slot === "top" && g.top - H * .03 - h < H * .045) slot = "chest";
  // Too tall for the room: shrink it (beats are sized in em) rather than cover the face or the captions.
  var room = Z.bottom - Z.top;
  if (slot !== "top" && h > room && room > 0) {
    var px = parseFloat(getComputedStyle(e).fontSize) || 40;
    e.style.fontSize = r3(px * Math.max(.55, room / h)) + "px";
    r = e.getBoundingClientRect(); w = r.width; h = r.height;
  }
  var bottom = Z.bottom - h;
  if (slot === "top") { x = (W - w) / 2; y = clamp(g.top - h - H * .03, H * .045, H * .15); }
  else if (slot === "chest") { x = clamp(g.x - w / 2, W * .05, W * .95 - w); y = clamp(Math.max(Z.top, (Z.top + Z.bottom) / 2 - h / 2 - H * .02), Z.top, Math.max(Z.top, bottom)); }
  else if (slot === "left" || slot === "right") {
    var cx = slot === "left" ? W * .4 : W * .6;
    x = clamp(cx - w / 2, W * .045, W * .955 - w);
    y = clamp(Math.max(Z.top, (Z.top + Z.bottom) / 2 - h / 2 - H * .03), Z.top, Math.max(Z.top, bottom));
  } else {
    x = clamp(g.x - w / 2, W * .05, W * .95 - w);
    y = clamp(Z.top, Z.top, Math.max(Z.top, bottom));
  }
  e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px";
  return { x: x, y: y, w: w, h: h };
}
/* Lists: shrink until they fit the room in front of the person. */
function fitHeight(e, minPx) {
  var Z = zone(), room = Z.bottom - Z.top;
  var px = parseFloat(e.style.fontSize) || 40;
  for (var k = 0; k < 14 && e.getBoundingClientRect().height > room && px > minPx; k++) { px *= .92; e.style.fontSize = r3(px) + "px"; }
}
/* ---------- number count-up ---------- */
function parseNum(v) {
  var m = String(v).match(/^([^\d]*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  var raw = m[2], n = parseFloat(raw.replace(/,/g, ""));
  if (!isFinite(n)) return null;
  return { pre: m[1], n: n, dec: (raw.split(".")[1] || "").length, comma: raw.indexOf(",") >= 0, suf: m[3] };
}
function fmtNum(x, P) {
  var s = x.toFixed(P.dec);
  if (P.comma) { var p = s.split("."); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); s = p.join("."); }
  return P.pre + s + P.suf;
}
function counter(v, b, dur) {
  var P = parseNum(b.value);
  return function (lt) { var c = clamp(lt / dur); var s = P && c < 1 ? fmtNum(P.n * E.out(c), P) : b.value; v.textContent = s; return s; };
}

function starburst(points, inner) {
  var pts = [];
  for (var k = 0; k < points * 2; k++) { var r = k % 2 ? inner : 50, a = k * Math.PI / points; pts.push(r3(50 + r * Math.cos(a)) + "% " + r3(50 + r * Math.sin(a)) + "%"); }
  return "polygon(" + pts.join(",") + ")";
}

/* ---------- beats ---------- */
function build(b) {
  var L = D.look;
  if (L === "headline") return b.kind === "echo" ? headlineEcho(b) : headline(b);
  if (L === "chrome") return chrome(b);
  if (L === "poster") return poster(b);
  if (L === "notebook") return notebook(b);
  if (L === "gilded") return gilded(b);
  if (L === "velvet") return velvet(b);
  if (L === "pulse") return pulse(b);
  if (L === "glass") return glass(b);
  if (L === "archive") return archive(b);
  return null;
}

/* A giant word's time on screen (life) and how solid it is at t (o), by look: its shade follows it. Null while it's off
   screen. */
function bigLife(L, b, t) {
  var l = L === "headline" ? life(t, b.start, b.end, .42, .16) : L === "chrome" ? life(t, b.start, b.end, .5, .3) : life(t, b.start, b.end, .45, .3);
  if (l) l.o = (L === "headline" ? clamp(l.t / .16) : L === "chrome" ? clamp(l.t / .2) : E.out(l.p)) * l.q;
  return l;
}
/* The soft shadow around the head while a word is up, so the word reads against any background. */
function shadeEl(h) {
  var e = el("div", "shade");
  e.style.background = "radial-gradient(ellipse 88% 36% at " + (h.x * 100) + "% " + (h.y * 100) + "%, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 72%)";
  hide(e);
  return e;
}
/* The shade alone, for an export (part "shade"): one per place the head is, as solid as its most solid word (the
   giant words behind the head only: not Chrome's captions and glass, nor Headline's echo). */
function buildShade() {
  var at = {};
  (D.beats || []).filter(function (b) { return b.kind === "big" && b.z !== "front"; }).forEach(function (b) {
    var h = b.head || D.head, k = r3(h.x) + "," + r3(h.y);
    (at[k] = at[k] || { head: h, beats: [] }).beats.push(b);
  });
  Object.keys(at).forEach(function (k) {
    var s = at[k], e = shadeEl(s.head);
    items.push(function (t) {
      var o = 0;
      s.beats.forEach(function (b) { var l = bigLife(D.look, b, t); if (l) o = Math.max(o, l.o); });
      o = r3(o * .9); if (o <= 0) { hide(e); return ""; }
      show(e, o); return "sh" + o;
    });
  });
}
/* A font's measures in ems, as Chrome lays it out here: its ascent and descent, and the height of its capitals. */
var METRICS = {};
function metrics(family, weight) {
  var k = family + " " + weight;
  if (METRICS[k]) return METRICS[k];
  var c = document.createElement("canvas").getContext("2d");
  c.font = weight + " 100px '" + family + "'";
  var m = c.measureText("HXE");
  return (METRICS[k] = { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100 });
}
/* Where a line's capitals start below the top of its box, in ems, at line height lh. */
function capTop(f, lh) { return (lh - f.asc - f.desc) / 2 + f.asc - f.cap; }

/* Headline: a giant word behind the head on every phrase, and the phrase's other words in thin type over it, sliding in
   one at a time as they're said. The giant words whip in and out sideways under a motion blur, each whip the other way
   from the last, like a whip pan; the first of each section instead draws its outline, then fills from the bottom up. */
var WHIP = .16;
/* A horizontal motion blur for one beat's word, its strength set every frame. */
function whipBlur(id) {
  var s = svgEl("svg", { width: 0, height: 0 }); root.appendChild(s);
  var f = svgEl("filter", { id: "whip" + id, x: "-50%", y: "-20%", width: "200%", height: "140%", "color-interpolation-filters": "sRGB" }, s);
  return svgEl("feGaussianBlur", { stdDeviation: "0 0" }, f);
}
function headline(b) {
  var v = (b.variant || 0) % 4, dir = (b.tone || 0) % 2 ? 1 : -1, g = G.head, lead = Boolean(b.lead);
  var A = metrics("Anton", 400), I = metrics("Inter", 300);
  var box = el("div", "hl-big v" + v), span = el("span", "f", box); span.textContent = b.text;
  var ol = lead ? el("span", "o", box) : null;
  if (ol) ol.textContent = b.text;
  var line = null, inner = null, ws = [], rows = 1;
  if (b.items && b.items.length) {
    line = el("div", "hl-thin"); inner = el("span", "", line);
    b.items.forEach(function (it, i) {
      if (i) inner.appendChild(document.createTextNode(" "));
      var w = el("span", it.key ? "w k" : "w", inner); w.textContent = it.text; ws.push({ e: w, at: it.at });
    });
  }
  // The thin line on one line while it reads at a good size, its letters spaced tighter if that's what keeps it on one;
  // else on two rows, balanced (a whole phrase over its giant word, the giant word marked in it). Every row of thin type
  // is room the giant word loses above the head, so two rows are kept smaller.
  var thin = 0;
  if (line) {
    thin = fit(line, D.W * .84, D.W * .05, D.W * .032, inner);
    if (thin < D.W * .04) {
      line.style.letterSpacing = inner.style.paddingLeft = ".16em";
      thin = fit(line, D.W * .84, D.W * .05, D.W * .032, inner);
    }
    if (thin < D.W * .035) {
      line.style.letterSpacing = inner.style.paddingLeft = "";
      line.classList.add("two");
      thin = fitLines(line, inner, 2, D.W * .86, D.W * .04, D.W * .032);
      rows = Math.max(1, Math.round(inner.getBoundingClientRect().height / (thin * 1.2)));
    }
  }
  var lead2 = (rows - 1) * thin * 1.2;
  var thinCap = thin * I.cap, gap = thin ? Math.max(10 * U, thin * .55) : 0, floor = D.H * .03;
  var above = thin ? thinCap + gap + lead2 : 0;
  // The head covers the giant word's lower third: its capitals start two thirds of their height above the head's top,
  // as big as the room above the head allows (the thin line over them), never too small to read.
  var room = g.top - floor - above;
  var size = fit(box, D.W * .86, Math.min(D.W * .46, Math.max(D.W * .1, room / (A.cap * .88))), D.W * .08, span);
  var capH = size * A.cap;
  // Legibility: at most 12% of cap height behind the head (was 33%: OPTIMISTIC hidden). Shrink handled by room/.88 above.
  var letters = Math.max(floor + above, g.top - capH * .88);
  box.style.top = r3(letters - size * capTop(A, .9)) + "px";
  if (line) line.style.top = r3(letters - gap - lead2 - thinCap - thin * capTop(I, 1.2)) + "px";
  if (ol) ol.style.webkitTextStroke = r3(Math.max(2, size * .02)) + "px #FF5222";
  // An export draws the giant word and the thin line apart (D.only): the line changes with every word said, the giant
  // word only as it comes and goes, so its big frames are captured a few times a phrase instead of with every word.
  var big = D.only !== "thin";
  if (!big) box.remove();
  if (line && D.only === "big") { line.remove(); line = null; }
  var blur = big ? whipBlur(b.id) : null, far = D.W * .45;
  return function (t) {
    var l = bigLife("headline", b, t); if (!l) { if (big) hide(box); if (line) hide(line); return ""; }
    var key = "";
    if (big) {
      var o = l.o, x = 0, bl = 0, sc = 1, wipe = 1, flood = 1;
      if (lead) {
        // Its outline draws across, then the colour floods up from the bottom.
        wipe = E.inOut(clamp(l.t / .34));
        flood = E.inOut(clamp((l.t - .36) / .36));
        sc = 1.05 - .05 * E.out(clamp(l.t / .9));
      } else {
        // In with the whip: from the side it moves away from, blurred along the way it moves, settling as it lands.
        var w = E.out(clamp(l.t / WHIP));
        x = -dir * (1 - w) * far; bl = (1 - w) * 46 * U;
        sc = 1.04 - .04 * E.out(clamp((l.t - WHIP * .5) / .45));
      }
      // Out with the next whip (the next word moves the other way: this one leaves that way).
      var ex = 1 - l.q;
      if (ex > 0) { var xe = ex * ex; x += -dir * xe * far; bl = Math.max(bl, xe * 46 * U); }
      show(box, r3(o));
      box.style.transform = "translateX(" + r3(x) + "px) translateY(" + r3(ex * -10 * U) + "px) scale(" + r3(sc) + ")";
      if (bl > .4) { blur.setAttribute("stdDeviation", r3(bl) + " 0"); box.style.filter = "url(#whip" + b.id + ")"; } else box.style.filter = "none";
      if (ol) {
        ol.style.clipPath = wipe < 1 ? "inset(-30% " + r3((1 - wipe) * 100) + "% -30% -10%)" : "none";
        ol.style.opacity = r3(1 - flood);
        span.style.backgroundSize = "100% " + r3(flood * 100) + "%";
      }
      key = r3(o) + ":" + r3(x) + ":" + r3(bl) + ":" + r3(sc) + ":" + r3(wipe) + ":" + r3(flood);
    }
    if (line) {
      show(line, r3(l.q));
      key += ":" + r3(l.q);
      ws.forEach(function (w) {
        // Each word slides in as it's said; one said just before the phrase goes comes in faster, at once at the end.
        var a = E.out(clamp((t - w.at) / clamp(b.end - w.at, .06, .3)));
        w.e.style.opacity = r3(a);
        w.e.style.transform = "translateX(" + r3((1 - a) * -28 * U) + "px)";
        key += ":" + r3(a);
      });
    }
    G.shadeO = Math.max(G.shadeO, l.o);
    return key;
  };
}
/* Headline's echo: a section's first word again, smaller and outlined, low in front of the person, drawing across just
   after it and drifting the way the next whip goes, then whipping out with it. */
function headlineEcho(b) {
  var A = metrics("Anton", 400), dir = (b.tone || 0) % 2 ? 1 : -1;
  var e = el("div", "hl-echo"), span = el("span", "", e); span.textContent = b.text;
  var size = fit(e, D.W * .78, D.W * .19, D.W * .08, span);
  span.style.webkitTextStroke = r3(Math.max(1.6, size * .016)) + "px rgba(255,98,52,.95)";
  var Z = zone(), capH = size * A.cap, base = Z.bottom - D.H * .012;
  e.style.top = r3(base - capH - size * capTop(A, 1)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .5, WHIP); if (!l) { hide(e); return ""; }
    var d = E.inOut(clamp((l.t - .16) / .45)), o = clamp((l.t - .16) / .08), ex = 1 - l.q;
    if (o <= 0) { hide(e); return "wait"; }
    show(e, r3(o * l.q));
    span.style.clipPath = d < 1 ? "inset(-30% " + r3((1 - d) * 100) + "% -30% -10%)" : "none";
    var x = -dir * l.t * 16 * U - dir * ex * ex * D.W * .45;
    e.style.transform = "translateX(" + r3(x) + "px)";
    return r3(o * l.q) + ":" + r3(d) + ":" + r3(x);
  };
}

/* ---------- sets (one still per colour) ---------- */
function buildSet() {
  if (D.look === "poster") return poSet();
  if (D.look === "archive") return arSet();
  if (D.look === "notebook") return nbSet();
}

window.__init = function (data) {
  D = data; root = document.getElementById("root");
  root.innerHTML = ""; items = []; G = { shadeO: 0 };
  root.style.width = D.W + "px"; root.style.height = D.H + "px";
  document.body.style.width = D.W + "px"; document.body.style.height = D.H + "px";
  U = Math.min(D.W, D.H) / 1080;
  G.head = headGeo();
  if (D.part === "set" && D.look === "velvet") return vvSet();
  if (D.part === "set") return buildSet();
  if (D.look === "glass" && (D.part === "loop" || D.part === "glow")) return glRibbon();
  if (D.look === "pulse" && D.part === "backdrop") return puBackdrop(root, D.variant, true);
  if (D.look === "glass" && D.part === "backdrop") return glBackdrop(root, D.variant, true);
  if (D.part === "shade" && D.look === "gilded") return gdShade();
  if (D.part === "shade") return buildShade();
  if (D.part === "backdrop" && D.look === "gilded") return gdBackdrop();
  if (D.part === "backdrop" && D.look === "velvet") return vvBackdrop();
  if (D.part === "backdrop") return crBackdrop(root, D.variant % 2 === 1, true);
  var shade = D.shade ? shadeEl(D.head) : null;
  (D.beats || []).forEach(function (b) { var f = build(b); if (f) items.push(f); });
  if (shade) items.push(function () { var o = r3(G.shadeO * .9); if (o <= 0) { hide(shade); return ""; } show(shade, o); return "sh" + o; });
};
/* The rows this drawing ever uses (plus room for movement and shadows), so the capture can skip the rest. */
window.__bounds = function () {
  if (!D || D.part === "set" || D.part === "backdrop") return null;
  var y0 = Infinity, y1 = -Infinity, kids = root.children;
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    // The shade around the head fades out by 72% of its 36%-of-the-height radius: only those rows.
    if (k.classList.contains("shade")) { var sy = D.head.y * D.H, sr = D.H * .36 * .74; y0 = Math.min(y0, sy - sr); y1 = Math.max(y1, sy + sr); continue; }
    if (k.tagName.toLowerCase() === "svg") {
      var ps = k.querySelectorAll("path");
      for (var j = 0; j < ps.length; j++) { var bb = ps[j].getBBox(); y0 = Math.min(y0, bb.y - 20); y1 = Math.max(y1, bb.y + bb.height + 20); }
      continue;
    }
    var r = k.getBoundingClientRect();
    if (r.height <= 0) continue;
    y0 = Math.min(y0, r.top); y1 = Math.max(y1, r.bottom);
  }
  if (!isFinite(y0)) return null;
  // Room for movement and shadows. A thin line on its own (Headline, D.only) only slides sideways.
  var m = (D.only === "thin" ? 48 : 150) * U;
  y0 = Math.max(0, Math.floor((y0 - m) / 2) * 2); y1 = Math.min(D.H, Math.ceil((y1 + m) / 2) * 2);
  return y1 - y0 > D.H * .85 ? null : { y: y0, h: y1 - y0 };
};
window.__frame = function (t) {
  if (!D) return "empty";
  if (D.part === "set" || D.part === "glow" || D.part === "backdrop") return "still";
  G.shadeO = 0;
  var k = [];
  for (var i = 0; i < items.length; i++) { var s = items[i](t); if (s) k.push(i + ":" + s); }
  return k.join("|") || "empty";
};
`;

/**
 * Bundled fonts each look uses (the Devanagari face backs every family up, for Hindi text). A face asked for in
 * italic that has no italic file (a script) is also declared italic, so the browser never slants it.
 */
const FACES: Array<[family: string, file: string, weight: number | string, style?: "italic"]> = [
  ["Anton", "Anton-Regular.ttf", 400],
  ["Inter", "Inter-Variable.ttf", "100 900"],
  ["Poppins", "Poppins-SemiBold.ttf", 600],
  ["Poppins", "Poppins-Bold.ttf", 700],
  ["Poppins", "Poppins-ExtraBold.ttf", 800],
  ["Poppins", "Poppins-Black.ttf", 900],
  ["Archivo Black", "ArchivoBlack-Regular.ttf", 400],
  ["Bebas Neue", "BebasNeue-Regular.ttf", 400],
  // The looks' italic serif (Chrome, Gilded, Pulse, Glass, Velvet, Notebook, Poster, Archive), script and display serif.
  ["Instrument Serif", "InstrumentSerif-Regular.ttf", 400],
  ["Instrument Serif", "InstrumentSerif-Italic.ttf", 400, "italic"],
  ["Great Vibes", "GreatVibes-Regular.ttf", 400],
  ["Great Vibes", "GreatVibes-Regular.ttf", 400, "italic"],
  // One weight: asked for bold, it stays itself instead of a smeared fake bold.
  ["DM Serif Display", "DMSerifDisplay-Regular.ttf", "400 900"],
];
const LOOK_FAMILIES: Record<string, string[]> = {
  headline: ["Anton", "Inter"],
  chrome: ["Anton", "Inter", "Instrument Serif"],
  poster: ["Anton", "Bebas Neue", "Inter", "Great Vibes", "Instrument Serif"],
  notebook: ["Poppins", "Instrument Serif"],
  gilded: ["Bebas Neue", "Inter", "Instrument Serif"],
  velvet: ["Poppins", "Inter", "Great Vibes", "Instrument Serif"],
  pulse: ["Archivo Black", "Poppins", "Instrument Serif"],
  glass: ["Inter", "Instrument Serif"],
  // Its huge words and years in DM Serif Display, its lines in Instrument Serif italic, its labels in Inter.
  archive: ["Inter", "DM Serif Display", "Instrument Serif"],
};

/**
 * The page's HTML. `fontUrl` turns a bundled font's file name into a link the page can load: on the worker, a font the
 * Chrome layer serves from memory (engine/html-layer.ts); /fonts/... in the editor's preview. `look` loads only that
 * look's fonts (every font when it's left out). Pure: no Node imports.
 */
export function designPage(fontUrl: (file: string) => string, look?: string): string {
  const families = look && LOOK_FAMILIES[look] ? new Set(LOOK_FAMILIES[look]) : null;
  const faces = FACES.filter(([family]) => !families || families.has(family))
    .map(([family, file, weight, style]) => `@font-face{font-family:'${family}';src:url('${fontUrl(file)}');font-weight:${weight};${style ? `font-style:${style};` : ""}font-display:block}`)
    .join("\n");
  const deva = `@font-face{font-family:'Noto Sans Devanagari';src:url('${fontUrl("NotoSansDevanagari-Variable.ttf")}');font-weight:100 900;font-display:block;unicode-range:U+0900-097F,U+1CD0-1CFF,U+200C-200D,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${faces}
${deva}
${CSS}
${CHROME_CSS}
${POSTER_CSS}
${NOTEBOOK_CSS}
${GILDED_CSS}
${VELVET_CSS}
${PULSE_CSS}
${GLASS_CSS}
${ARCHIVE_CSS}
</style></head><body><div id="root"></div><script>${JS}
${NOTEBOOK_JS}
${CHROME_JS}
${POSTER_JS}
${GILDED_JS}
${VELVET_JS}
${PULSE_JS}
${GLASS_JS}
${ARCHIVE_JS}</script></body></html>`;
}

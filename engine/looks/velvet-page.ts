/**
 * Velvet's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, place, zone, metrics, counter...). Pure: no Node imports.
 *
 *  set    the wine-red velvet studio behind the person (a still per section): lit behind the head, soft pleats, grain
 *  big    the heavy white word behind the head, a few small words over it, sharpening out of a blur as it lands
 *  phone  a glass phone card standing behind the head, its line written above the head, a gold badge on its corner
 *  say    bold white captions low, each word popping in as it's said, the strong word in gold script
 *  chip   a gold coin badge beside the head, the figure or the words by it
 *  trend  a full-screen drop onto black velvet: a red line falling through it (a gold one climbing), a glass arrow tile
 *         over the line, the figure counting under it
 *  orb    a full-screen gold orb, the items orbiting it on glass labels as they're said
 *  scene  a full-screen headline, heavy white with a gold script line (or a figure; or the end card and its button)
 *  crowd  white figures, one of them gold
 *
 * Every frame is computed from t (no clocks), and what's still returns the same key, so the capture reuses the frame.
 */

import { VELVET_TREND } from "./velvet";

export const VELVET_CSS = String.raw`
/* Velvet */
.vv-set,.vv-back{left:0;top:0;overflow:hidden}
.vv-set>div,.vv-set>svg,.vv-back>div,.vv-back>svg{position:absolute;left:0;top:0;width:100%;height:100%}
.vv-word{left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:900;line-height:1.05;white-space:nowrap;letter-spacing:-.035em;color:#FFFFFF}
.vv-word span{display:inline-block;filter:drop-shadow(0 .03em .06em rgba(40,0,10,.45))}
.vv-wk{left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;color:rgba(255,255,255,.88);white-space:nowrap;letter-spacing:-.005em;line-height:1.2}
.vv-script{font-family:'Great Vibes','Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:0}
.vv-gold{display:inline-block;color:transparent;-webkit-background-clip:text;background-clip:text}
.vv-say{text-align:center;color:#FFFFFF;line-height:1}
.vv-line{display:inline-block;font-family:'Poppins','Noto Sans Devanagari';font-weight:800;white-space:nowrap;line-height:1.2;letter-spacing:-.01em;text-shadow:0 2px 3px rgba(30,0,8,.55),0 4px 18px rgba(30,0,8,.5)}
.vv-line .w{display:inline-block}
.vv-line .vv-acc{font-size:1.75em;line-height:.8;padding:0 .08em;text-shadow:none;filter:drop-shadow(0 0 .025em rgba(18,0,6,.95)) drop-shadow(0 .04em .12em rgba(18,0,6,.75))}
.vv-phone{overflow:hidden}
.vv-phone>i{position:absolute;display:block}
.vv-pk{position:absolute;left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;color:rgba(255,255,255,.86);white-space:nowrap;line-height:1.15}
.vv-pb{position:absolute;left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:800;color:#FFFFFF;white-space:nowrap;line-height:1.05;letter-spacing:-.03em}
.vv-badge{border-radius:30%;padding:.2em;color:#3A1D02}
.vv-badge svg,.vv-coin svg,.vv-tile svg,.vv-go svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.vv-chip{display:flex;align-items:center;gap:.5em;padding:.3em .85em .3em .3em;border-radius:2em;background:rgba(24,4,10,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16),0 .4em 1em rgba(20,0,6,.35);color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:700;white-space:nowrap;line-height:1.1;letter-spacing:.02em;text-transform:uppercase}
.vv-coin{flex:none;width:1.55em;height:1.55em;border-radius:50%;padding:.32em;color:#3A1D02}
.vv-cv{font-weight:800;letter-spacing:0}
.vv-scene{left:0;top:0;overflow:hidden}
.vv-flat{position:absolute;left:0;top:0;width:100%;height:100%;background:#0B0305}
.vv-edge{left:0;width:100%;pointer-events:none}
.vv-tile{position:absolute;border-radius:22%;padding:5%;color:#fff;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.05) 45%,rgba(255,255,255,.1));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.32),inset 0 2px 0 rgba(255,255,255,.4),0 1em 2em rgba(0,0,0,.5)}
.vv-tile svg{width:62%;height:62%;margin:19%}
.vv-tv{position:absolute;left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:900;color:#fff;line-height:1;white-space:nowrap;letter-spacing:-.03em}
.vv-tl{position:absolute;left:0;width:100%;text-align:center;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;color:rgba(255,255,255,.8);white-space:nowrap;letter-spacing:.16em;text-transform:uppercase}
.vv-orb{position:absolute;border-radius:50%}
.vv-tag{position:absolute;padding:.38em .9em;border-radius:2em;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;color:#fff;white-space:nowrap;line-height:1.1;background:linear-gradient(180deg,rgba(255,255,255,.24),rgba(255,255,255,.09));box-shadow:inset 0 0 0 1px rgba(255,255,255,.34),0 .4em 1em rgba(0,0,0,.35)}
.vv-ot{position:absolute;left:0;width:100%;text-align:center;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.15}
.vv-stack{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff}
.vv-sk{font-family:'Poppins','Noto Sans Devanagari';font-weight:600;color:rgba(255,255,255,.85);white-space:nowrap;line-height:1.2}
.vv-sh{font-family:'Poppins','Noto Sans Devanagari';font-weight:900;line-height:1;letter-spacing:-.035em;white-space:nowrap;color:#fff;filter:drop-shadow(0 .03em .08em rgba(0,0,0,.5))}
.vv-st{white-space:nowrap;line-height:1.1}
.vv-go{display:flex;align-items:center;justify-content:center;width:2em;height:2em;border-radius:50%;padding:.5em;color:#3A1D02}
.vv-crowd{display:flex;flex-direction:column;align-items:center;color:#fff;font-family:'Poppins','Noto Sans Devanagari'}
.vv-crowd .num{font-weight:900;line-height:1;white-space:nowrap;letter-spacing:-.03em;filter:drop-shadow(0 .03em .08em rgba(30,0,8,.5))}
.vv-crowd .lab{font-weight:700;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;text-shadow:0 1px 2px rgba(30,0,8,.6),0 2px 12px rgba(30,0,8,.5);margin-top:.45em}
`;

export const VELVET_JS = String.raw`
/* ---------- Velvet ---------- */
var VV_TREND = ${VELVET_TREND};
/* Two rooms, one per section: wine, and a deeper oxblood with a warm light from the side. */
var VV_PAL = [
  { wine: ["#C02A49", "#86132D", "#460818", "#1C0309"], glow: "255,96,132", gold: "#F2C46A", rgb: "242,196,106", hi: "#FFE6AE", lo: "#B07A28" },
  { wine: ["#9A1A37", "#640D25", "#2E0511", "#100206"], glow: "255,128,96", gold: "#EBB45C", rgb: "235,180,92", hi: "#FFDA98", lo: "#9C6220" }
];
function vvPal(b) { return VV_PAL[(b && b.variant || 0) % 2]; }
function vvBox(e, x, y, w, h) { e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px"; e.style.width = r3(w) + "px"; e.style.height = r3(h) + "px"; }
function vvSvg(parent, w, h) { return svgEl("svg", { width: r3(w), height: r3(h), viewBox: "0 0 " + r3(w) + " " + r3(h) }, parent); }
function vvDraw(p, len, d) { p.setAttribute("stroke-dasharray", r3(len) + " " + r3(len + 2)); p.setAttribute("stroke-dashoffset", r3(len * (1 - d))); }
function vvGold(P) { return "linear-gradient(180deg," + P.hi + " 0%," + P.gold + " 55%," + P.lo + " 100%)"; }
function vvCoin(P) { return "radial-gradient(circle at 34% 28%,#FFF7DE 0%," + P.hi + " 28%," + P.gold + " 60%," + P.lo + " 100%)"; }
/* Static grain over a still (drawn once). */
function vvGrain(parent, id, a) {
  var gs = vvSvg(parent, D.W, D.H), f = svgEl("filter", { id: id, x: 0, y: 0, width: "100%", height: "100%" }, svgEl("defs", {}, gs));
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: r3(.85 / Math.max(.5, U)), numOctaves: 2, seed: 3, stitchTiles: "stitch" }, f);
  svgEl("feColorMatrix", { type: "matrix", values: "0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .92  0 0 0 " + a + " 0" }, f);
  svgEl("rect", { width: "100%", height: "100%", filter: "url(#" + id + ")" }, gs);
}
/* Soft velvet pleats: two layers of vertical folds at different widths. */
function vvPleats(parent, o) {
  var p = el("div", "", parent), a = r3(D.W * .11), b2 = r3(D.W * .17);
  p.style.background = "repeating-linear-gradient(90deg,rgba(0,0,0,.24) 0px,rgba(0,0,0,0) " + r3(a * .3) + "px,rgba(255,255,255,.05) " + r3(a * .55) + "px,rgba(0,0,0,0) " + r3(a * .78) + "px,rgba(0,0,0,.24) " + a + "px),repeating-linear-gradient(90deg,rgba(0,0,0,.14) 0px,rgba(0,0,0,0) " + r3(b2 * .4) + "px,rgba(255,255,255,.035) " + r3(b2 * .6) + "px,rgba(0,0,0,.14) " + b2 + "px)";
  p.style.opacity = o;
  p.style.webkitMaskImage = p.style.maskImage = "linear-gradient(180deg,#000 0%,rgba(0,0,0,.75) 55%,rgba(0,0,0,.35) 100%)";
}

function velvet(b) {
  switch (b.kind) {
    case "big": return vvWord(b);
    case "say": return vvSay(b);
    case "phone": return vvPhone(b);
    case "chip": return vvChip(b);
    case "scene": return vvScene(b);
    case "trend": return vvTrend(b);
    case "orb": return vvOrb(b);
    case "crowd": return vvCrowd(b);
  }
  return null;
}

/* The room: wine velvet lit behind the head, pleats, a warm light from one side, the floor falling into shadow, grain.
   One still per section's colour (opaque: the person goes over it). */
function vvSet() {
  var v = (D.variant || 0) % 2, P = VV_PAL[v], g = G.head, W = D.W, H = D.H;
  var bk = el("div", "vv-set"); vvBox(bk, 0, 0, W, H);
  el("div", "", bk).style.background = "radial-gradient(ellipse " + r3(W * 1.25) + "px " + r3(H * .72) + "px at " + r3(g.x) + "px " + r3(g.y + g.w * .2) + "px," + P.wine[0] + " 0%," + P.wine[1] + " 32%," + P.wine[2] + " 66%," + P.wine[3] + " 100%)";
  vvPleats(bk, v ? .75 : .6);
  el("div", "", bk).style.background = "radial-gradient(ellipse " + r3(Math.max(g.w * 1.5, W * .42)) + "px " + r3(Math.max(g.w * 1.9, W * .5)) + "px at " + r3(g.x) + "px " + r3(g.y + g.w * .15) + "px,rgba(" + P.glow + ",.3),rgba(" + P.glow + ",0) 70%)";
  el("div", "", bk).style.background = v
    ? "linear-gradient(90deg,rgba(0,0,0,0) 55%,rgba(255,170,100,.1) 85%,rgba(255,190,120,.16) 100%)"
    : "linear-gradient(90deg,rgba(255,170,110,.1) 0%,rgba(0,0,0,0) 35%)";
  el("div", "", bk).style.background = "linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(10,0,3,.5) 100%)";
  vvGrain(bk, "vvgs" + v, .07);
  el("div", "", bk).style.background = "radial-gradient(ellipse 95% 80% at 50% 42%,rgba(0,0,0,0) 55%,rgba(8,0,2,.5) 100%)";
}

/* A full-screen drop's lit backdrop, a still under it: black velvet, a wine glow behind the middle and a warm gold
   light at its heart, faint pleats, grain. */
function vvBackdrop() {
  var v = (D.variant || 0) % 2, P = VV_PAL[v], W = D.W, H = D.H;
  var bk = el("div", "vv-back"); vvBox(bk, 0, 0, W, H);
  el("div", "", bk).style.background = "#0B0305";
  el("div", "", bk).style.background = "radial-gradient(ellipse 85% 48% at 50% 46%,rgba(" + P.glow + ",.22),rgba(" + P.glow + ",0) 72%),radial-gradient(ellipse 50% 26% at 50% 47%,rgba(" + P.rgb + ",.12),rgba(" + P.rgb + ",0) 70%)" + (v ? ",radial-gradient(ellipse 70% 40% at 100% 100%,rgba(" + P.glow + ",.14),rgba(" + P.glow + ",0) 70%)" : ",radial-gradient(ellipse 70% 40% at 0% 0%,rgba(" + P.glow + ",.12),rgba(" + P.glow + ",0) 70%)");
  vvPleats(bk, .28);
  vvGrain(bk, "vvgb" + v, .06);
  el("div", "", bk).style.background = "radial-gradient(ellipse 90% 75% at 50% 46%,rgba(0,0,0,0) 50%,rgba(0,0,0,.6) 100%)";
}

/* A full-screen drawing's curtain: black velvet dropping from the top, a gold edge running with it (the lit backdrop is a
   still under it from 0.4 s, and the curtain's flat cloth fades off it), rising again at the end. Returns f(t) ->
   {lt, te, fade, key} or null. */
function vvCurtain(sc, b, flat) {
  var W = D.W, H = D.H, P = vvPal(b), edge = el("div", "vv-edge"), eh = Math.max(3, 4 * U);
  edge.style.height = r3(eh) + "px";
  edge.style.background = "linear-gradient(90deg,rgba(" + P.rgb + ",0)," + P.gold + " 20%," + P.hi + " 50%," + P.gold + " 80%,rgba(" + P.rgb + ",0))";
  edge.style.boxShadow = "0 0 " + r3(18 * U) + "px rgba(" + P.rgb + ",.8),0 " + r3(6 * U) + "px " + r3(26 * U) + "px rgba(" + P.glow + ",.5)";
  hide(edge);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .42); if (!l) { hide(sc); hide(edge); return null; }
    show(sc, 1);
    var lt = l.t, te = (1 - l.q) * .42;
    var down = E.inOut(clamp(lt / .34)) * (1 - E.inOut(clamp((te - .1) / .3))), y = H * down;
    // Never a frame with no transparent pixel (it's saved without alpha, and FFmpeg stops on the change): at least 2 px
    // stay open below the cloth until the full frame less its cut corner takes over.
    var clip = down >= .999 ? "path('M0 2L2 0H" + r3(W) + "V" + r3(H) + "H0Z')" : "inset(0 0 " + r3(Math.max(2, H - y)) + "px 0)";
    sc.style.clipPath = clip;
    var eo = down > .002 && down < .999 ? 1 : 0;
    if (eo) { show(edge, 1); edge.style.top = r3(y - eh / 2) + "px"; } else hide(edge);
    var fo = te > 0 ? clamp(te / .1) : 1 - clamp((lt - .48) / .12);
    if (fo > .002) { flat.style.visibility = "visible"; flat.style.opacity = r3(fo); } else flat.style.visibility = "hidden";
    return { lt: lt, te: te, fade: 1 - clamp(te / .14), key: clip + ":" + eo + ":" + r3(fo) };
  };
}

/* The heavy word behind the head: lower case, white, the head over its lower part, a few small words over it; it
   sharpens out of a blur as it settles, and blurs away. */
function vvWord(b) {
  var g = G.head, W = D.W, A = metrics("Poppins", 900);
  var box = el("div", "vv-word"), span = el("span", "", box); span.textContent = b.text;
  var kick = b.kicker ? el("div", "vv-wk") : null;
  var floor = D.H * .035, room = Math.max(D.H * .06, g.top - floor);
  var size = fit(box, W * .86, clamp(room / (A.cap * .88), W * .1, W * .25), W * .07, span);
  var capH = size * A.cap, kh = kick ? size * .3 : 0;
  var letters = Math.max(floor + kh, g.top - capH * .88);
  box.style.top = r3(letters - size * capTop(A, 1.05)) + "px";
  // A head so high (a lean in, a close-up) that it would hide most of the letters: the word (and its small words) move to
  // the wider side of it, clear of it (hair or a scarf runs a little past the head as measured), staying in the frame.
  if ((letters + capH - g.top) / capH > .6) {
    var ww = span.getBoundingClientRect().width, hl = g.x - g.w * .5, hr = g.x + g.w * .5, shift;
    var side = W - hr >= hl ? W * .96 - hr - g.w * .06 : hl - g.w * .06 - W * .04;
    // Too wide for that side: smaller (to half, a figure further: it keeps every digit) so all of it shows beside the head.
    if (ww > side && side >= ww * (/\d/.test(b.text) ? .4 : .5)) {
      size *= side / ww; box.style.fontSize = r3(size) + "px"; ww = span.getBoundingClientRect().width; capH = size * A.cap;
      box.style.top = r3(letters - size * capTop(A, 1.05)) + "px";
    }
    if (W - hr >= hl) shift = Math.max(0, Math.min(W * .96 - ww / 2, hr + g.w * .06 + ww / 2) - W / 2);
    else shift = Math.min(0, Math.max(W * .04 + ww / 2, hl - g.w * .06 - ww / 2) - W / 2);
    box.style.left = r3(shift) + "px"; if (kick) kick.style.left = r3(shift) + "px";
  }
  if (kick) {
    var ks = el("span", "", kick); ks.textContent = b.kicker; fit(kick, W * .8, size * .19, W * .028, ks);
    var kr = kick.getBoundingClientRect();
    kick.style.top = r3(letters - kr.height - size * .04) + "px";
  }
  return function (t) {
    var l = life(t, b.start, b.end, .45, .3); if (!l) { hide(box); if (kick) hide(kick); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .14) * l.q, blur = (1 - p) * 20 * U + (1 - l.q) * 12 * U;
    show(box, r3(o));
    box.style.filter = blur > .25 ? "blur(" + r3(blur) + "px)" : "none";
    box.style.transform = "scale(" + r3(1.12 - .12 * p) + ")";
    var key = r3(o) + ":" + r3(p) + ":" + r3(blur);
    if (kick) {
      var k = E.out(clamp((l.t - .12) / .35));
      show(kick, r3(k * l.q)); kick.style.transform = "translateY(" + r3((1 - k) * 12 * U) + "px)";
      key += ":" + r3(k);
    }
    return key;
  };
}

/* Captions: bold white, low, each word popping in as it's said; the strong word big in gold script. */
function vvSay(b) {
  var items = b.items || [], c = D.captions || { top: .675, bottom: .765 }, P = vvPal(b);
  var box = el("div", "vv-say"); box.style.left = r3(D.W * .04) + "px"; box.style.width = r3(D.W * .92) + "px";
  var line = el("div", "vv-line", box), ws = [], hasKey = false;
  items.forEach(function (it, i) {
    if (i) line.appendChild(document.createTextNode(" "));
    var w = el("span", it.key ? "w vv-acc vv-script vv-gold" : "w", line); w.textContent = it.text;
    if (it.key) { w.style.backgroundImage = vvGold(P); hasKey = true; }
    ws.push({ e: w, at: it.at, k: Boolean(it.key) });
  });
  fit(line, D.W * .9, D.W * (hasKey ? .058 : .064), D.W * .036, line);
  var hgt = box.getBoundingClientRect().height, top = c.top * D.H, room = (c.bottom - c.top) * D.H;
  box.style.top = r3(top + Math.max(0, (room - hgt) / 2)) + "px";
  capShade(box, line, "20,0,8");
  return function (t) {
    var l = life(t, b.start, b.end, .16, .14); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var key = r3(l.q);
    ws.forEach(function (w) {
      var a = clamp((t - w.at + .04) / (w.k ? .3 : .16)), s = w.k ? E.out(a) : E.backS(a);
      w.e.style.opacity = r3(clamp(a * 2.2));
      w.e.style.transform = w.k ? "translateY(" + r3((1 - s) * 10 * U) + "px) rotate(" + r3(-4 * (1 - s)) + "deg)" : "scale(" + r3(.84 + .16 * s) + ")";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* A glass phone card standing behind the head: a pill at its top, its line written over the head (small words, then the
   big ones), a gold badge on its corner, a glare crossing the glass once; then still. */
function vvPhone(b) {
  var g = G.head, W = D.W, H = D.H, P = vvPal(b);
  var pw = clamp(g.w * 1.7, W * .5, W * .76), ph = Math.min(H * .74, pw * 2.05);
  var cx = clamp(g.x, pw / 2 + W * .03, W - pw / 2 - W * .03);
  var want = pw * (b.kicker ? .5 : .4), top = clamp(g.top - want, H * .022, Math.max(H * .022, g.top - pw * .26));
  var ph2 = el("div", "vv-phone"); vvBox(ph2, cx - pw / 2, top, pw, ph); ph2.style.borderRadius = r3(pw * .14) + "px";
  ph2.style.background = "linear-gradient(168deg,rgba(255,255,255,.27) 0%,rgba(255,255,255,.09) 24%,rgba(255,255,255,.035) 56%,rgba(255,255,255,.1) 100%),radial-gradient(ellipse 80% 40% at 50% 0%,rgba(" + P.glow + ",.18),rgba(" + P.glow + ",0) 70%)";
  ph2.style.boxShadow = "0 " + r3(26 * U) + "px " + r3(60 * U) + "px rgba(25,0,8,.45),inset 0 0 0 " + r3(Math.max(1.5, 2 * U)) + "px rgba(255,255,255,.4),inset 0 " + r3(3 * U) + "px 0 rgba(255,255,255,.32),inset 0 0 " + r3(40 * U) + "px rgba(255,255,255,.06)";
  var isl = el("i", "", ph2); isl.style.cssText = "left:" + r3(pw * .35) + "px;top:" + r3(pw * .045) + "px;width:" + r3(pw * .3) + "px;height:" + r3(pw * .075) + "px;border-radius:" + r3(pw) + "px;background:rgba(10,0,4,.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)";
  var glare = el("i", "", ph2); glare.style.cssText = "left:0;top:0;width:100%;height:100%;background:linear-gradient(115deg,rgba(255,255,255,0) 35%,rgba(255,255,255,.2) 45%,rgba(255,255,255,0) 55%);background-size:300% 100%;background-repeat:no-repeat";
  // The words: between the pill and the head (at least this room), the big line last, just over the head.
  // With the head high (a lean in, a close-up) there's little room over it: the pill gives way, the small words go and
  // the line moves up to the card's top edge, over the head (at a readable size: a head leaning right up to the top
  // can still touch its letters).
  var y0 = top + pw * .135, y1 = Math.max(y0 + W * .1, g.top - 12 * U), room = y1 - y0, inner = pw * .86;
  var tight = g.top < y0 + W * .05;
  if (tight) { isl.style.display = "none"; y0 = top + pw * .035; y1 = Math.max(y0 + W * .05, g.top + (g.top - y0) * .25); room = y1 - y0; }
  var big = el("div", "vv-pb", ph2), bsp = el("span", "", big); bsp.textContent = b.text;
  var bs = fit(big, inner, Math.min(pw * .19, Math.max(tight ? W * .062 : 0, room * (b.kicker && !tight ? .58 : .9))), Math.max(12, W * .045), bsp);
  var bh = big.getBoundingClientRect().height, kick = null, kh = 0;
  big.style.top = r3(y1 - top - bh) + "px";
  if (b.kicker && !tight) {
    kick = el("div", "vv-pk", ph2); var ksp = el("span", "", kick); ksp.textContent = b.kicker;
    fit(kick, inner, Math.max(12, Math.min(bs * .42, room * .3)), Math.max(10, W * .026), ksp);
    kh = kick.getBoundingClientRect().height;
    kick.style.top = r3(y1 - top - bh - kh - bs * .02) + "px";
  }
  var badge = el("div", "vv-badge"), bw = Math.max(34 * U, pw * .13);
  vvBox(badge, cx + pw / 2 - bw * .7, top - bw * .25, bw, bw); badge.innerHTML = icon(b.icon) || icon("check");
  badge.style.background = vvCoin(P); badge.style.boxShadow = "0 0 " + r3(18 * U) + "px rgba(" + P.rgb + ",.65),0 " + r3(6 * U) + "px " + r3(14 * U) + "px rgba(25,0,8,.4)";
  return function (t) {
    var l = life(t, b.start, b.end, .55, .32); if (!l) { hide(ph2); hide(badge); return ""; }
    var p = E.out5(l.p), o = clamp(l.t / .2) * l.q, out = 1 - l.q;
    show(ph2, r3(o));
    ph2.style.transform = "translateY(" + r3((1 - p) * 90 * U + out * 30 * U) + "px) scale(" + r3(.94 + .06 * p) + ")";
    var k = kick ? E.out(clamp((l.t - .25) / .35)) : 1, w = E.out(clamp((l.t - (kick ? .38 : .28)) / .4));
    if (kick) { kick.style.opacity = r3(k); kick.style.transform = "translateY(" + r3((1 - k) * 10 * U) + "px)"; }
    big.style.opacity = r3(w); big.style.transform = "translateY(" + r3((1 - w) * 16 * U) + "px) scale(" + r3(1.06 - .06 * w) + ")";
    var bp = E.back(clamp((l.t - .55) / .35));
    show(badge, r3(clamp(bp * 2) * l.q)); badge.style.transform = "translateY(" + r3((1 - p) * 90 * U + out * 30 * U) + "px) scale(" + r3(Math.max(0, bp)) + ")";
    var gl = E.inOut(clamp((l.t - .5) / .9)); glare.style.backgroundPosition = r3(130 - gl * 160) + "% 0";
    return r3(o) + ":" + r3(p) + ":" + r3(k) + ":" + r3(w) + ":" + r3(bp) + ":" + r3(gl);
  };
}

/* A gold coin badge beside the head (by the face when there's room, else on the chest): its icon, the figure in gold,
   the words. */
function vvChip(b) {
  var P = vvPal(b), g = G.head, W = D.W, e = el("div", "vv-chip");
  var coin = el("span", "vv-coin", e); coin.innerHTML = icon(b.icon) || icon("check"); coin.style.background = vvCoin(P);
  coin.style.boxShadow = "0 0 .5em rgba(" + P.rgb + ",.6)";
  if (b.value) { var v = el("span", "vv-cv vv-gold", e); v.textContent = b.value; v.style.backgroundImage = vvGold(P); }
  var tx = el("span", "", e); tx.textContent = b.text;
  e.style.fontSize = r3(W * .036) + "px";
  var right = b.slot !== "left", gap = 16 * U, edge = W * .035;
  var avail = right ? W - edge - (g.x + g.w * .58 + gap) : g.x - g.w * .58 - gap - edge;
  fit(e, Math.max(avail, W * .2), W * .036, W * .026, e);
  var r = e.getBoundingClientRect();
  if (r.width <= avail && avail > 0) {
    var x = right ? g.x + g.w * .58 + gap : g.x - g.w * .58 - gap - r.width, y = clamp(g.y + g.w * .12 - r.height / 2, D.H * .06, D.H * .6);
    e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px";
  } else { fit(e, W * .84, W * .04, W * .026, e); place(e, "chest"); }
  var from = right ? 1 : -1;
  return function (t) {
    var l = life(t, b.start, b.end, .4, .22); if (!l) { hide(e); return ""; }
    var p = E.backS(l.p), o = clamp(l.t / .12) * l.q;
    show(e, r3(o));
    e.style.transform = "translateX(" + r3((1 - E.out(l.p)) * from * 24 * U) + "px) scale(" + r3(.7 + .3 * p) + ")";
    var c = E.out(clamp((l.t - .12) / .4));
    coin.style.transform = "rotateY(" + r3((1 - c) * 360) + "deg)";
    return r3(o) + ":" + r3(p) + ":" + r3(c);
  };
}

/* A full-screen drop onto black velvet: a red line falling through it (a gold one climbing), drawn with a glowing head;
   a glass tile with its arrow over the line; the figure counting under it, its label under that. */
function vvTrend(b) {
  var W = D.W, H = D.H, P = vvPal(b), falls = b.icon !== "trend", col = falls ? "#FF2E4F" : P.gold, rgb = falls ? "255,46,79" : P.rgb;
  var sc = el("div", "vv-scene"); vvBox(sc, 0, 0, W, H);
  var flat = el("div", "vv-flat", sc);
  var svg = vvSvg(sc, W, H); svg.style.position = "absolute"; svg.style.left = "0"; svg.style.top = "0";
  var pts = [], n = 9;
  for (var i = 0; i < n; i++) {
    var u = i / (n - 1), base = falls ? .17 + .62 * Math.pow(u, 1.15) : .8 - .62 * Math.pow(u, 1.15), j = (i && i < n - 1) ? (rnd(b.id * 7 + i) - .5) * .13 : 0;
    pts.push([W * (-.04 + 1.08 * u), H * (base + j)]);
  }
  var d = "M" + r3(pts[0][0]) + " " + r3(pts[0][1]);
  for (var k = 1; k < n; k++) d += "L" + r3(pts[k][0]) + " " + r3(pts[k][1]);
  var haze = svgEl("path", { d: d, fill: "none", stroke: "rgba(" + rgb + ",.22)", "stroke-width": r3(26 * U), "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
  var line = svgEl("path", { d: d, fill: "none", stroke: col, "stroke-width": r3(7 * U), "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
  line.style.filter = "drop-shadow(0 0 " + r3(7 * U) + "px rgba(" + rgb + ",.95))";
  var len = line.getTotalLength(), dot = svgEl("circle", { r: r3(11 * U), fill: "#fff" }, svg);
  dot.style.filter = "drop-shadow(0 0 " + r3(12 * U) + "px " + col + ")";
  var ts = W * .28, tile = el("div", "vv-tile", sc); vvBox(tile, W / 2 - ts / 2, H * .41 - ts / 2, ts, ts);
  tile.innerHTML = icon(b.icon) || icon(falls ? "down" : "up"); tile.style.fontSize = r3(W * .04) + "px";
  tile.style.boxShadow = getComputedStyle(tile).boxShadow + ",0 0 " + r3(40 * U) + "px rgba(" + rgb + ",.35)";
  var val = el("div", "vv-tv", sc), vsp = el("span", "", val); vsp.textContent = b.value; fit(val, W * .86, W * .17, W * .08, vsp);
  val.style.top = r3(H * .41 + ts / 2 + W * .06) + "px";
  var count = counter(vsp, b, VV_TREND);
  var lab = b.text ? el("div", "vv-tl", sc) : null;
  if (lab) { var lsp = el("span", "", lab); lsp.textContent = b.text; fit(lab, W * .84, W * .036, W * .024, lsp); lab.style.top = r3(H * .41 + ts / 2 + W * .06 + val.getBoundingClientRect().height + W * .025) + "px"; }
  var cur = vvCurtain(sc, b, flat);
  return function (t) {
    var s = cur(t); if (!s) return "";
    var lt = s.lt, key = s.key, dr = E.inOut(clamp((lt - .35) / VV_TREND));
    vvDraw(line, len, dr); vvDraw(haze, len, dr);
    var at = line.getPointAtLength(len * dr); dot.setAttribute("cx", r3(at.x)); dot.setAttribute("cy", r3(at.y));
    dot.style.opacity = r3(clamp((lt - .35) / .1) * (1 - clamp((lt - .35 - VV_TREND) / .3)) * s.fade);
    line.style.opacity = haze.style.opacity = r3(s.fade);
    var tp = E.back(clamp((lt - .25) / .4));
    tile.style.opacity = r3(clamp(tp * 2) * s.fade); tile.style.transform = "scale(" + r3(Math.max(0, .6 + .4 * tp)) + ")";
    var vo = E.out(clamp((lt - .35) / .35));
    val.style.opacity = r3(vo * s.fade); val.style.transform = "translateY(" + r3((1 - vo) * 24 * U) + "px)";
    key += ":" + r3(dr) + ":" + r3(tp) + ":" + r3(vo) + ":" + count(lt - .35);
    if (lab) { var lo = E.out(clamp((lt - .55) / .35)); lab.style.opacity = r3(lo * s.fade); key += ":" + r3(lo); }
    return key;
  };
}

/* A full-screen gold orb: it swells in, a thin orbit drawing round it, and each item comes out on a glass label as it's
   said, flying along the orbit from behind the orb to its own place in front (left to right, as said) and drifting on
   slowly there, never hidden; its title over it, the key word in gold script. */
function vvOrb(b) {
  var W = D.W, H = D.H, P = vvPal(b), items = b.items || [];
  var sc = el("div", "vv-scene"); vvBox(sc, 0, 0, W, H);
  var flat = el("div", "vv-flat", sc);
  var R = W * .23, cx = W / 2, cy = H * .48, rx = R * 1.9, ry = R * .6, tilt = -.14;
  var back = vvSvg(sc, W, H); back.style.position = "absolute"; back.style.left = "0"; back.style.top = "0";
  var ring = function (a0, a1) {
    var d = "", m = 40;
    for (var i = 0; i <= m; i++) { var a = a0 + (a1 - a0) * i / m, x = Math.cos(a) * rx, y = Math.sin(a) * ry; d += (i ? "L" : "M") + r3(cx + x * Math.cos(tilt) - y * Math.sin(tilt)) + " " + r3(cy + x * Math.sin(tilt) + y * Math.cos(tilt)); }
    return d;
  };
  var rb = svgEl("path", { d: ring(Math.PI, Math.PI * 2), fill: "none", stroke: "rgba(" + P.rgb + ",.45)", "stroke-width": r3(2 * U) }, back), rbl = rb.getTotalLength();
  var orb = el("div", "vv-orb", sc); vvBox(orb, cx - R, cy - R, 2 * R, 2 * R);
  orb.style.background = "radial-gradient(circle at 36% 30%,rgba(255,252,236,.95) 0%,rgba(255,240,196,.55) 9%,rgba(255,240,196,0) 24%),repeating-radial-gradient(circle at 42% 38%,rgba(255,255,255,.05) 0px,rgba(255,255,255,.05) " + r3(2 * U) + "px,rgba(0,0,0,0) " + r3(2 * U) + "px,rgba(0,0,0,0) " + r3(8 * U) + "px),radial-gradient(circle at 46% 42%," + P.hi + " 0%," + P.gold + " 36%," + P.lo + " 70%,#3A2006 100%)";
  orb.style.boxShadow = "inset " + r3(-R * .22) + "px " + r3(-R * .28) + "px " + r3(R * .5) + "px rgba(60,24,0,.55),inset " + r3(R * .06) + "px " + r3(R * .08) + "px " + r3(R * .2) + "px rgba(255,240,200,.35),0 0 " + r3(R * .7) + "px rgba(" + P.rgb + ",.38)";
  var front = vvSvg(sc, W, H); front.style.position = "absolute"; front.style.left = "0"; front.style.top = "0";
  var rf = svgEl("path", { d: ring(0, Math.PI), fill: "none", stroke: "rgba(" + P.rgb + ",.7)", "stroke-width": r3(2.4 * U) }, front), rfl = rf.getTotalLength();
  var tags = items.map(function (it, i) {
    var e = el("div", "vv-tag", sc); e.textContent = it.text; e.style.fontSize = r3(W * .036) + "px";
    fit(e, W * .5, W * .036, W * .024, e);
    var r = e.getBoundingClientRect();
    return { e: e, w: r.width, h: r.height, at: it.at, slot: Math.PI + .3 - (Math.PI + .6) * (i + .5) / Math.max(1, items.length) };
  });
  var title = null;
  if (b.text) {
    title = el("div", "vv-ot", sc); var tsp = el("span", "", title); words(tsp, b.text, b.accent, "vv-acc vv-script vv-gold");
    var ac = title.querySelector(".vv-acc"); if (ac) { ac.style.backgroundImage = vvGold(P); ac.style.fontSize = "1.8em"; }
    fit(title, W * .86, W * .052, W * .03, tsp);
    title.style.top = r3(cy - R - ry * .4 - W * .07 - title.getBoundingClientRect().height) + "px";
  }
  var cur = vvCurtain(sc, b, flat), spin = .05;
  return function (t) {
    var s = cur(t); if (!s) return "";
    var lt = s.lt, key = s.key, op = E.out5(clamp((lt - .22) / .6));
    orb.style.opacity = r3(clamp(op * 1.4) * s.fade); orb.style.transform = "scale(" + r3(.6 + .4 * op) + ")";
    var rd = E.inOut(clamp((lt - .4) / .7)); vvDraw(rb, rbl, rd); vvDraw(rf, rfl, rd);
    rb.style.opacity = rf.style.opacity = r3(s.fade);
    key += ":" + r3(op) + ":" + r3(rd);
    if (title) { var to = E.out(clamp((lt - .3) / .4)); title.style.opacity = r3(to * s.fade); title.style.transform = "translateY(" + r3((1 - to) * 16 * U) + "px)"; key += ":" + r3(to); }
    tags.forEach(function (g) {
      var a = clamp((t - g.at + .05) / .7);
      if (a <= 0) { g.e.style.opacity = 0; return; }
      var out = E.out5(a), th = g.slot + 1.1 * (1 - E.inOut(a)) - spin * Math.max(0, t - g.at - .65);
      var x = Math.cos(th) * rx, y = Math.sin(th) * ry, depth = (Math.sin(th) + 1) / 2;
      var px = cx + x * Math.cos(tilt) - y * Math.sin(tilt), py = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
      px = clamp(px, g.w / 2 + W * .03, W - g.w / 2 - W * .03);
      g.e.style.left = r3(px - g.w / 2) + "px"; g.e.style.top = r3(py - g.h / 2) + "px";
      g.e.style.zIndex = depth > .5 || Math.abs(x) > R + g.w * .45 ? "3" : "1";
      g.e.style.opacity = r3(clamp(a * 2.5) * (.72 + .28 * depth) * s.fade);
      g.e.style.transform = "scale(" + r3((.86 + .14 * depth) * (.6 + .4 * out)) + ")";
      key += ":" + r3(px) + "," + r3(py);
    });
    orb.style.zIndex = "2";
    return key;
  };
}

/* A full-screen headline on black velvet: a small line, the heavy white words, the line after them in gold script; or
   the figure counting up; or the end card, its gold button pulsing. */
function vvScene(b) {
  var W = D.W, H = D.H, P = vvPal(b);
  var sc = el("div", "vv-scene"); vvBox(sc, 0, 0, W, H);
  var flat = el("div", "vv-flat", sc);
  var stack = el("div", "vv-stack", sc); stack.style.left = r3(W * .06) + "px"; stack.style.width = r3(W * .88) + "px";
  var parts = [], count = null;
  if (b.kicker) { var k = el("div", "vv-sk", stack); k.textContent = b.kicker; fit(k, W * .84, W * .05, W * .03, k); parts.push({ e: k, at: .25, dy: 14 }); }
  if (b.value) {
    var nb = el("div", "vv-sh", stack); nb.textContent = b.value; fit(nb, W * .86, W * .42, W * .14, nb);
    parts.push({ e: nb, at: .3, dy: 0, blur: true }); count = counter(nb, b, .85);
  } else {
    var hd = el("div", "vv-sh", stack), hs = el("span", "", hd); hs.textContent = b.text.toLowerCase();
    fitHeading(hd, hs, W * .88, W * (b.icon ? .15 : .2), W * .08, H * .26);
    parts.push({ e: hd, at: .3, dy: 0, blur: true });
    if (b.tail) {
      var tl = el("div", "vv-st vv-script", stack), ts = el("span", "vv-gold", tl); ts.textContent = b.tail; ts.style.backgroundImage = vvGold(P);
      fit(tl, W * .84, W * .1, W * .05, ts); tl.style.marginTop = r3(W * .02) + "px";
      parts.push({ e: tl, at: .55, dy: 16 });
    }
    if (b.icon) {
      var go = el("div", "vv-go", stack); go.innerHTML = icon(b.icon) || icon("arrow"); go.style.background = vvCoin(P);
      go.style.boxShadow = "0 0 1.2em rgba(" + P.rgb + ",.6)"; go.style.fontSize = r3(W * .08) + "px"; go.style.marginTop = r3(W * .06) + "px";
      parts.push({ e: go, at: .55, dy: 20, go: true });
    }
  }
  var hh = stack.getBoundingClientRect().height; stack.style.top = r3(H * .46 - hh / 2) + "px";
  var cur = vvCurtain(sc, b, flat);
  return function (t) {
    var s = cur(t); if (!s) return "";
    var lt = s.lt, key = s.key;
    parts.forEach(function (p) {
      var a = E.out(clamp((lt - p.at) / .42));
      p.e.style.opacity = r3(clamp(a * 1.5) * s.fade);
      var tf = "translateY(" + r3((1 - a) * p.dy * U) + "px)";
      if (p.blur) { var bl = (1 - a) * 16 * U; p.e.style.filter = bl > .25 ? "blur(" + r3(bl) + "px)" : ""; tf += " scale(" + r3(1.1 - .1 * a) + ")"; }
      if (p.go) { var pu = Math.sin(clamp((lt - 1.1) / .6) * Math.PI); tf += " scale(" + r3(1 + .06 * pu) + ")"; key += ":" + r3(pu); }
      p.e.style.transform = tf;
      key += ":" + r3(a);
    });
    if (count) key += ":" + count(lt - .3);
    return key;
  };
}

/* White figures in two rows; one of them turns gold, a ring opening round it; the count over them. */
function vvCrowd(b) {
  var W = D.W, P = vvPal(b), e = el("div", "vv-crowd"), cols = 7, rows = 2, gw = W * .74, cell = gw / cols, gh = cell * 1.1 * rows;
  var count = null;
  if (b.value) { var nb = el("div", "num", e); nb.textContent = b.value; nb.style.fontSize = r3(W * .14) + "px"; fit(nb, W * .8, W * .14, W * .07, nb); count = counter(nb, b, .8); }
  var holder = el("div", "", e); holder.style.position = "relative"; holder.style.width = r3(gw) + "px"; holder.style.height = r3(gh) + "px";
  var svg = vvSvg(holder, gw, gh), figs = [], lit = 10;
  var at = function (i) { var c = i % cols, r = Math.floor(i / cols); return [cell * (c + .5) + (r % 2 ? cell * .2 : -cell * .2), cell * 1.1 * (r + .5)]; };
  for (var i = 0; i < cols * rows; i++) {
    var c = at(i), s = cell * .36, g2 = svgEl("g", {}, svg);
    svgEl("circle", { cx: r3(c[0]), cy: r3(c[1] - s * .62), r: r3(s * .36) }, g2);
    svgEl("path", { d: "M" + r3(c[0] - s * .72) + " " + r3(c[1] + s * .95) + "C" + r3(c[0] - s * .72) + " " + r3(c[1] + s * .02) + " " + r3(c[0] - s * .4) + " " + r3(c[1] - s * .12) + " " + r3(c[0]) + " " + r3(c[1] - s * .12) + "C" + r3(c[0] + s * .4) + " " + r3(c[1] - s * .12) + " " + r3(c[0] + s * .72) + " " + r3(c[1] + s * .02) + " " + r3(c[0] + s * .72) + " " + r3(c[1] + s * .95) + "Z" }, g2);
    g2.setAttribute("fill", "rgba(255,255,255,.86)");
    figs.push({ g: g2, c: c });
  }
  var ring = svgEl("circle", { cx: r3(at(lit)[0]), cy: r3(at(lit)[1]), r: r3(cell * .4), fill: "none", stroke: P.hi, "stroke-width": r3(2.4 * U) }, svg);
  if (b.text) { var lb = el("div", "lab", e); lb.textContent = b.text; lb.style.fontSize = r3(W * .034) + "px"; fit(lb, W * .84, W * .034, W * .022, lb); }
  place(e, "chest"); gdLow(e); backShade(e, "20,0,8", .5);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q, key = r3(o) + ":" + r3(p);
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 36 * U - (1 - l.q) * 18 * U) + "px)";
    figs.forEach(function (f, i) {
      var a = E.backS(clamp((l.t - i * .03) / .3));
      f.g.style.opacity = r3(clamp(a * 1.5));
      f.g.setAttribute("transform", "translate(" + r3(f.c[0] * (1 - a)) + " " + r3(f.c[1] * (1 - a)) + ") scale(" + r3(a) + ")");
      key += r3(a);
    });
    var on = E.out(clamp((l.t - .75) / .25)), pulse = clamp((l.t - .75) / .8);
    figs[lit].g.setAttribute("fill", on > .5 ? P.gold : "rgba(255,255,255,.86)");
    figs[lit].g.style.filter = on > .5 ? "drop-shadow(0 0 " + r3(10 * U) + "px rgba(" + P.rgb + ",.95))" : "none";
    ring.style.opacity = r3(on * (1 - pulse)); ring.setAttribute("r", r3(cell * (.36 + .5 * E.out(pulse))));
    key += ":" + r3(on) + ":" + r3(pulse);
    if (count) key += ":" + count(l.t - .2);
    return key;
  };
}
`;

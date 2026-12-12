/**
 * Gilded's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, place, zone, metrics, counter...). Pure: no Node imports.
 *
 *  big    the cream word behind the head, rising out of its own horizon line as the light gilds it, an instrument
 *         drawing itself around the head (by tone: a radar sweeping, an art-deco fan opening, a dial whose needle
 *         swings; a figure counts up on the dial). The closing word rains gold confetti.
 *  shade  the dusk over the top of the frame while the words are up (drawn once for the whole edit, at a quarter size)
 *  say    its captions, low: a few words in spaced capitals, the strong word among them in gold italic serif
 *  scene  a full-screen cutaway through a gold-rimmed iris onto warm black and gold: a small line, a stacked cream
 *         headline and a pill (or a gold figure counting up; or the end card with a button and confetti)
 *  page   the same iris onto a 3D app page flying in, tilted, that lands and holds: the headline in gold on it
 *  chip   dark glass with a gold rim and a gold icon, sliding in from the side
 *  list   a deck of glass cards, each item dealt on top as it's said, the older ones stepping back
 *  crowd  rows of figures in perspective, one in front lit gold
 *  chart  a glass card whose gold bars rise to the value as it counts
 *
 * Every frame is computed from t (no clocks), and what's still returns the same key, so the capture reuses the frame.
 */

import { GILDED_COUNT, GILDED_LAND } from "./gilded";

export const GILDED_CSS = String.raw`
/* Gilded */
.gd-hold{left:0;width:100%;overflow:hidden}
.gd-word{position:absolute;left:0;width:100%;text-align:center;font-family:'Bebas Neue','Noto Sans Devanagari';font-weight:400;line-height:.9;white-space:nowrap}
.gd-cream{display:inline-block;color:transparent;-webkit-background-clip:text;background-clip:text;background-repeat:no-repeat;background-size:300% 100%,100% 100%;background-position:140% 0,0 0;
  background-image:linear-gradient(100deg,rgba(255,214,140,0) 40%,rgba(255,206,120,.95) 50%,rgba(255,214,140,0) 60%),linear-gradient(180deg,#FFF9EC 0%,#F6EBD3 48%,#E9D3A8 82%,#D9B97E 100%);
  filter:drop-shadow(0 .012em 0 rgba(40,24,6,.55)) drop-shadow(0 .05em .09em rgba(0,0,0,.42))}
.gd-deco{left:0;pointer-events:none}
.gd-rule{left:0;height:2px;pointer-events:none}
.gd-conf{left:0;top:0;pointer-events:none}
.gd-conf i{position:absolute;display:block;left:0;top:0}
.gd-veil{left:0;top:0;width:100%}
.gd-say{text-align:center;color:#F7F0E2;line-height:1}
.gd-line{display:inline-block;font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:.2em;text-transform:uppercase;white-space:nowrap;line-height:1.25;text-shadow:0 1px 2px rgba(0,0,0,.66),0 2px 14px rgba(0,0,0,.55)}
.gd-line .w{display:inline-block}
.gd-line .gd-acc{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;text-transform:none;letter-spacing:-.01em;font-size:2.25em;line-height:.8;padding:0 .06em;text-shadow:0 0 3px rgba(0,0,0,.5),0 2px 5px rgba(0,0,0,.5),0 4px 22px rgba(0,0,0,.5)}
.gd-it{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;font-size:1.18em;letter-spacing:0}
.gd-glass{background:linear-gradient(180deg,rgba(255,236,200,.13),rgba(255,236,200,.02) 46%,rgba(255,236,200,0) 56%,rgba(255,236,200,.04)),linear-gradient(140deg,rgba(38,29,20,.86),rgba(14,11,8,.9));box-shadow:0 .5em 1.2em rgba(0,0,0,.45),inset 0 1px 0 rgba(255,240,210,.32),inset 0 -1px 0 rgba(0,0,0,.45)}
.gd-sheen{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:inherit;background:linear-gradient(105deg,rgba(255,220,150,0) 38%,rgba(255,220,150,.22) 48%,rgba(255,220,150,0) 58%);background-size:300% 100%;background-repeat:no-repeat;pointer-events:none}
.gd-chip{display:flex;align-items:center;gap:.55em;padding:.42em 1em .42em .42em;border-radius:2em;color:#F6EEDF;font-family:'Inter','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.1}
.gd-chip.noic{padding-left:1em}
.gd-ic{flex:none;width:1.62em;height:1.62em;border-radius:50%;padding:.36em;color:#2A1A06;box-shadow:0 0 .6em rgba(var(--g),.55),inset 0 -.1em .2em rgba(80,40,0,.35)}
.gd-ic svg,.gd-go svg,.gd-logo svg,.gd-tile svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.gd-val{font-family:'Bebas Neue','Noto Sans Devanagari';font-weight:400;font-size:1.45em;letter-spacing:.02em;line-height:1;padding-top:.06em}
.gd-scene{left:0;top:0;overflow:hidden}
.gd-flat{position:absolute;left:0;top:0;width:100%;height:100%;background:radial-gradient(ellipse 85% 55% at 50% 46%,#2B1F10 0%,#140E08 55%,#0A0705 100%)}
.gd-iris{border-radius:50%;pointer-events:none}
.gd-stack{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;color:#F6EBD6}
.gd-kick{display:flex;align-items:center;gap:.8em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:.36em;text-transform:uppercase;white-space:nowrap;line-height:1.2}
.gd-kick span{padding-left:.36em}
.gd-kick svg{width:.8em;height:.8em;fill:currentColor}
.gd-head{font-family:'Bebas Neue','Noto Sans Devanagari';font-weight:400;line-height:.92;white-space:nowrap;letter-spacing:.015em;filter:drop-shadow(0 .02em .05em rgba(0,0,0,.55))}
.gd-head span{color:#F6EBD6}
.gd-goldtext{display:inline-block;color:transparent;-webkit-background-clip:text;background-clip:text;background-repeat:no-repeat;background-size:300% 100%,100% 100%;background-position:140% 0,0 0}
.gd-pill{display:flex;align-items:center;gap:.5em;padding:.38em .95em .38em .5em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:500;white-space:nowrap;color:#F6EBD6;line-height:1.15}
.gd-pill .st{width:1.15em;height:1.15em;flex:none}
.gd-pill .st svg{width:100%;height:100%}
.gd-pill .tx{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-size:1.12em}
.gd-big{font-family:'Bebas Neue','Noto Sans Devanagari';font-weight:400;line-height:1;white-space:nowrap;filter:drop-shadow(0 .02em .06em rgba(0,0,0,.55))}
.gd-go{display:flex;width:1.9em;height:1.9em;padding:.46em;border-radius:50%;color:#2A1A06}
.gd-stage{position:absolute}
.gd-page{position:absolute;border-radius:1.4em;padding:1em 1.1em 1.2em;color:#F4EAD5;font-family:'Inter','Noto Sans Devanagari';transform-origin:50% 0;
  background:linear-gradient(180deg,rgba(255,238,205,.12),rgba(255,238,205,.03) 30%,rgba(255,238,205,0) 70%),linear-gradient(160deg,#241B12,#140F0A 60%,#100C08);
  box-shadow:0 2.2em 3.4em rgba(0,0,0,.55),inset 0 1px 0 rgba(255,236,200,.35),inset 0 0 0 1px rgba(255,226,170,.16)}
.gd-bar{display:flex;align-items:center;gap:.6em;margin-bottom:1.3em}
.gd-logo{display:flex;width:1.7em;height:1.7em;padding:.36em;border-radius:50%;color:#2A1A06;flex:none}
.gd-bar i{display:block;height:.42em;border-radius:1em;background:rgba(255,236,205,.16)}
.gd-bar .sp{flex:1}
.gd-bar .bt{width:3.4em;height:1.4em;border-radius:1em}
.gd-hero{text-align:center;margin-bottom:1.1em}
.gd-pk{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-size:1.35em;color:#F4EAD5;white-space:nowrap;line-height:1.1}
.gd-ph{font-family:'Bebas Neue','Noto Sans Devanagari';line-height:.95;white-space:nowrap;margin-top:.08em}
.gd-pt{font-size:.92em;color:rgba(244,234,213,.72);white-space:nowrap;margin-top:.45em}
.gd-rows{display:flex;flex-direction:column;gap:.55em}
.gd-row{display:flex;align-items:center;gap:.7em;padding:.62em .8em;border-radius:.8em;background:rgba(255,236,205,.06);box-shadow:inset 0 0 0 1px rgba(255,236,205,.1)}
.gd-row .dt{width:.7em;height:.7em;border-radius:50%;flex:none}
.gd-row .rt{flex:1;font-weight:600;white-space:nowrap;overflow:hidden}
.gd-row .sk{display:block;height:.5em;border-radius:1em;background:rgba(255,236,205,.18)}
.gd-row .tg{width:2.2em;height:1.2em;border-radius:1em;flex:none;position:relative;background:rgba(255,236,205,.16)}
.gd-row .tg b{position:absolute;top:.15em;left:.15em;width:.9em;height:.9em;border-radius:50%;background:#F4EAD5}
.gd-slide{position:relative;height:.36em;border-radius:1em;margin:1.3em .3em 1.2em;background:rgba(255,236,205,.14)}
.gd-slide .fl{position:absolute;left:0;top:0;height:100%;border-radius:1em}
.gd-slide .kn{position:absolute;top:50%;width:1.1em;height:1.1em;margin:-.55em 0 0 -.55em;border-radius:50%;background:#FFF4DE}
.gd-tiles{display:flex;gap:.6em}
.gd-tile{flex:1;height:5.2em;border-radius:.9em;display:flex;align-items:flex-end;padding:.6em;box-shadow:inset 0 0 0 1px rgba(255,236,205,.14)}
.gd-tile span{display:flex;width:1.5em;height:1.5em;padding:.3em;border-radius:50%;color:#2A1A06}
.gd-deck{color:#F6EEDF;font-family:'Inter','Noto Sans Devanagari'}
.gd-dt{display:table;margin:0 auto .7em;padding:.5em 1.1em .5em 1.4em;border-radius:2em;font-weight:600;font-size:.72em;letter-spacing:.3em;text-transform:uppercase;white-space:nowrap;background:rgba(14,11,8,.74);box-shadow:inset 0 0 0 1px rgba(255,226,170,.22),0 .3em .9em rgba(0,0,0,.35)}
.gd-dh{position:relative}
.gd-card{position:absolute;left:0;bottom:0;width:100%;display:flex;align-items:center;gap:.7em;padding:.62em 1em;border-radius:.85em;transform-origin:50% 100%}
.gd-cn{font-family:'Bebas Neue','Noto Sans Devanagari';font-size:1.5em;line-height:1;padding-top:.06em;flex:none}
.gd-ct{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gd-crowd{display:flex;flex-direction:column;align-items:center;color:#F6EEDF;font-family:'Inter','Noto Sans Devanagari'}
.gd-crowd .num{font-family:'Bebas Neue','Noto Sans Devanagari';line-height:1;white-space:nowrap}
.gd-crowd .lab{font-weight:600;letter-spacing:.24em;text-transform:uppercase;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 12px rgba(0,0,0,.5);margin-top:.45em}
.gd-chart{padding:.75em .95em .65em;border-radius:1em;color:#F6EEDF;font-family:'Inter','Noto Sans Devanagari'}
.gd-chart .row{display:flex;align-items:flex-end;justify-content:space-between;gap:.6em;margin-bottom:.5em}
.gd-chart .lab{font-weight:600;font-size:.8em;letter-spacing:.22em;text-transform:uppercase;color:rgba(246,238,223,.78);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-bottom:.4em}
.gd-chart .num{font-family:'Bebas Neue','Noto Sans Devanagari';font-size:2.7em;line-height:1;white-space:nowrap}
.gd-back{left:0;top:0;overflow:hidden}
.gd-back>div,.gd-back>svg{position:absolute;left:0;top:0;width:100%;height:100%}
`;

export const GILDED_JS = String.raw`
/* ---------- Gilded ---------- */
var GD_COUNT = ${GILDED_COUNT}, GD_LAND = ${GILDED_LAND};
/* Two golds, one per section: champagne and amber. */
var GD_PAL = [{ a: "#E9C37C", rgb: "233,195,124", hi: "#FFE6B0", lo: "#A8742C" }, { a: "#F0A953", rgb: "240,169,83", hi: "#FFD9A0", lo: "#A45A1A" }];
function gdPal(b) { return GD_PAL[(b && b.variant || 0) % 2]; }
function gdGold(P) { return "linear-gradient(100deg,rgba(255,248,230,0) 40%,rgba(255,250,236,.95) 50%,rgba(255,248,230,0) 60%),linear-gradient(180deg," + P.hi + " 0%," + P.a + " 52%," + P.lo + " 100%)"; }
function gdCoin(P) { return "radial-gradient(circle at 34% 28%,#FFF6DC 0%," + P.hi + " 26%," + P.a + " 58%," + P.lo + " 100%)"; }
function gdBox(e, x, y, w, h) { e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px"; e.style.width = r3(w) + "px"; e.style.height = r3(h) + "px"; }
function gdSvg(parent, w, h) { return svgEl("svg", { width: r3(w), height: r3(h), viewBox: "0 0 " + r3(w) + " " + r3(h) }, parent); }
function gdArc(cx, cy, r, a0, a1) {
  var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
  return "M" + r3(x0) + " " + r3(y0) + "A" + r3(r) + " " + r3(r) + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + r3(x1) + " " + r3(y1);
}
/* Moves a front graphic down to the bottom of the room under the chin (just over the captions), as far from the face as
   it can be. Velvet's crowd uses it too. */
function gdLow(e) {
  var Z = zone(), h = e.getBoundingClientRect().height, k = Math.max(.7, Math.min(1, (Z.bottom - Z.top) / h));
  // Too tall for the room under the chin: smaller (to 70%) rather than run into the captions under it.
  if (k < 1) { e.style.transformOrigin = "50% 0"; e.style.scale = String(r3(k)); }
  e.style.top = r3(Math.max(Z.top, Z.bottom - h * k)) + "px";
}
/* A soft dark pool behind a front graphic, drawn with it, so it reads on a bright wall or a busy shirt. Velvet's crowd
   uses it too. */
function backShade(box, rgb, a) {
  var w = box.offsetWidth, h = box.offsetHeight, s = el("i", "", box);
  s.style.cssText = "position:absolute;z-index:-1;left:" + r3(-w * .18) + "px;top:" + r3(-h * .22) + "px;width:" + r3(w * 1.36) + "px;height:" + r3(h * 1.44) + "px;background:radial-gradient(closest-side,rgba(" + rgb + "," + a + "),rgba(" + rgb + "," + r3(a * .45) + ") 62%,rgba(" + rgb + ",0))";
}
/* Adds to an element's box-shadow (its class's, as computed). */
function gdRim(e, extra) { var cs = getComputedStyle(e).boxShadow; e.style.boxShadow = (cs && cs !== "none" ? cs + "," : "") + extra; }
function gdDraw(p, len, d) { p.setAttribute("stroke-dasharray", r3(len) + " " + r3(len + 2)); p.setAttribute("stroke-dashoffset", r3(len * (1 - d))); }
var GD_STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z"/></svg>';
/* The 2 px corner a full-screen drawing keeps cut, so no frame is fully opaque (Chrome would save it without alpha). */
function gdCorner() { return "path('M0 2L2 0H" + r3(D.W) + "V" + r3(D.H) + "H0Z')"; }

function gilded(b) {
  switch (b.kind) {
    case "big": return gdWord(b);
    case "say": return gdSay(b);
    case "scene": return gdScene(b);
    case "page": return gdPage(b);
    case "chip": return gdChip(b);
    case "list": return gdCards(b);
    case "crowd": return gdCrowd(b);
    case "chart": return gdChart(b);
  }
  return null;
}
/* A word's time on screen: it rises over half a second, holds, and sets over a third. */
function gdLife(b, t) { var l = life(t, b.start, b.end, .5, .32); if (l) l.o = clamp(l.t / .14) * l.q; return l; }

/* The cream word: rising out of its horizon line from behind the head, its tracking closing in, the light gilding it
   once; a gold hairline drawing out along the horizon; an instrument around the head (by tone: a radar, an art-deco fan,
   a dial). A figure counts up while the dial's needle swings to it. */
function gdWord(b) {
  var g = G.head, W = D.W, A = metrics("Bebas Neue", 400), P = gdPal(b), num = Boolean(b.value);
  var way = num ? 2 : (b.tone || 0) % 3;
  var deco = el("div", "gd-deco"), rule = el("div", "gd-rule");
  var hold = el("div", "gd-hold"), box = el("div", "gd-word", hold), span = el("span", "gd-cream", box);
  span.textContent = b.text;
  var floor = D.H * .035, room = Math.max(D.H * .05, g.top - floor);
  // Big, the head over the lower part of its letters (38%): the person in front of it is the look.
  var size = fit(box, W * .9, clamp(room / (A.cap * .62), W * .2, W * .36), W * .11, span);
  var capH = size * A.cap, letters = Math.max(floor, g.top - capH * .62);
  // A head so high (a lean in, a close-up) that it would hide most of the letters: the word moves to the wider side of
  // it, clear of it (hair or a scarf runs a little past the head as measured), staying in the frame.
  var ww = span.getBoundingClientRect().width, shift = 0;
  if ((letters + capH - g.top) / capH > .6) {
    var hl = g.x - g.w * .5, hr = g.x + g.w * .5, side = W - hr >= hl ? W * .96 - hr - g.w * .06 : hl - g.w * .06 - W * .04;
    // Too wide for that side: smaller (to half, a figure further) so all of it shows beside the head.
    if (ww > side && side >= ww * (num ? .4 : .5)) { size *= side / ww; box.style.fontSize = r3(size) + "px"; ww = span.getBoundingClientRect().width; capH = size * A.cap; }
    if (W - hr >= hl) shift = Math.max(0, Math.min(W * .96 - ww / 2, hr + g.w * .06 + ww / 2) - W / 2);
    else shift = Math.min(0, Math.max(W * .04 + ww / 2, hl - g.w * .06 - ww / 2) - W / 2);
    box.style.left = r3(shift) + "px";
  }
  var lh = .9, padTop = capH * .3, base = letters + capH;
  hold.style.top = r3(letters - padTop) + "px"; hold.style.height = r3(padTop + capH + Math.max(3, capH * .05)) + "px";
  box.style.top = r3(padTop - size * capTop(A, lh)) + "px";
  var word = { top: letters, h: capH, w: span.getBoundingClientRect().width, base: base };
  var count = num ? counter(span, b, GD_COUNT - .2) : null;
  // The hairline along the horizon, under the letters (the head hides its middle).
  gdBox(rule, W * .05, base + Math.max(6, capH * .07), W * .9, Math.max(1.5, 2 * U));
  rule.style.background = "linear-gradient(90deg,rgba(" + P.rgb + ",0)," + P.a + " 18%," + P.hi + " 50%," + P.a + " 82%,rgba(" + P.rgb + ",0))";
  rule.style.boxShadow = "0 0 " + r3(10 * U) + "px rgba(" + P.rgb + ",.6)";
  deco.style.filter = "drop-shadow(0 0 " + r3(4 * U) + "px rgba(" + P.rgb + ",.7))";
  var drawDeco = way === 0 ? gdRadar(deco, b, word, P) : way === 1 ? gdFan(deco, b, word, P) : gdDial(deco, b, word, P, num);
  var conf = b.icon === "sparkles" ? gdConfetti(b, P, D.H * .5) : null;
  return function (t) {
    var l = gdLife(b, t); if (!l) { hide(hold); hide(deco); hide(rule); if (conf) conf(-1); return ""; }
    var p = E.out5(l.p), o = l.o, set = 1 - l.q, sw = E.inOut(clamp((l.t - .3) / .9));
    show(hold, 1); show(deco, r3(o)); show(rule, r3(o));
    box.style.opacity = r3(o);
    box.style.transform = "translateY(" + r3((1 - p) * capH * 1.08 + set * capH * .7) + "px)";
    box.style.letterSpacing = r3(.12 * (1 - p) + .03) + "em";
    span.style.backgroundPosition = r3(140 - sw * 185) + "% 0,0 0";
    rule.style.transform = "scaleX(" + r3(E.inOut(clamp((l.t - .1) / .6))) + ")";
    var key = r3(o) + ":" + r3(p) + ":" + r3(set) + ":" + r3(sw) + ":" + drawDeco(l.t);
    if (count) key += ":" + count(l.t - .2);
    if (conf) key += ":" + conf(l.t);
    G.shadeO = Math.max(G.shadeO, o);
    return key;
  };
}
/* A radar around the head: dotted rings opening out, a beam sweeping round with a fading trail, blips lighting as it
   passes. The rings fade out down the body. */
function gdRadar(deco, b, word, P) {
  var g = G.head, W = D.W, R = clamp(g.w * 1.55, W * .38, W * .62), cx = g.x, cy = Math.max(word.top + word.h * .9, g.top + g.w * .5);
  var y0 = Math.max(0, cy - R - 10 * U), h = cy + R * .35 - y0, c = cy - y0;
  gdBox(deco, 0, y0, W, h);
  deco.style.webkitMaskImage = deco.style.maskImage = "linear-gradient(180deg,#000 " + r3(Math.max(0, (c - R * .1) / h * 100)) + "%,rgba(0,0,0,0) 100%)";
  var svg = gdSvg(deco, W, h), rings = [];
  [.42, .71, 1].forEach(function (k, i) {
    rings.push(svgEl("circle", { cx: r3(cx), cy: r3(c), r: r3(R * k), fill: "none", stroke: i === 2 ? P.a : "rgba(255,240,215,.55)", "stroke-width": r3((i === 2 ? 2.2 : 2.6) * U), "stroke-dasharray": i === 2 ? "none" : "0 " + r3(11 * U), "stroke-linecap": "round" }, svg));
  });
  var cross = svgEl("path", { d: "M" + r3(cx - R) + " " + r3(c) + "H" + r3(cx + R) + "M" + r3(cx) + " " + r3(c - R) + "V" + r3(c), stroke: "rgba(255,240,215,.28)", "stroke-width": r3(1.4 * U), "stroke-dasharray": r3(3 * U) + " " + r3(7 * U) }, svg);
  var trail = [], n = 12, wedge = .055;
  for (var i = 0; i < n; i++) trail.push(svgEl("path", { fill: P.a }, svg));
  var beam = svgEl("path", { stroke: P.hi, "stroke-width": r3(3 * U), "stroke-linecap": "round" }, svg);
  var blips = [0, 1, 2, 3].map(function (k) {
    var a = Math.PI * (1.12 + .76 * (k + rnd(b.id * 5 + k) * .7) / 3.7), r = R * (.5 + rnd(b.id * 3 + k) * .42);
    return { a: a, e: svgEl("circle", { cx: r3(cx + Math.cos(a) * r), cy: r3(c + Math.sin(a) * r), r: r3(6 * U), fill: P.hi }, svg) };
  });
  var spin = 2.3, a0 = Math.PI * 1.02;
  return function (lt) {
    var grow = E.out(clamp(lt / .6));
    rings.forEach(function (e, i) { e.setAttribute("r", r3(R * [.42, .71, 1][i] * (.55 + .45 * grow))); e.style.opacity = r3(clamp(grow * 1.4 - i * .15)); });
    cross.style.opacity = r3(grow * .9);
    var on = clamp((lt - .15) / .25), th = a0 + spin * Math.max(0, lt - .15);
    trail.forEach(function (e, i) {
      var b1 = th - i * wedge, b0 = b1 - wedge;
      e.setAttribute("d", "M" + r3(cx) + " " + r3(c) + "L" + r3(cx + Math.cos(b0) * R) + " " + r3(c + Math.sin(b0) * R) + "A" + r3(R) + " " + r3(R) + " 0 0 1 " + r3(cx + Math.cos(b1) * R) + " " + r3(c + Math.sin(b1) * R) + "Z");
      e.style.opacity = r3(on * .2 * Math.pow(1 - i / n, 1.6));
    });
    beam.setAttribute("d", "M" + r3(cx) + " " + r3(c) + "L" + r3(cx + Math.cos(th) * R) + " " + r3(c + Math.sin(th) * R));
    beam.style.opacity = r3(on);
    var bk = "";
    blips.forEach(function (x) {
      var since = ((th - x.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), lit = on * clamp(1 - since / 2.2);
      x.e.style.opacity = r3(lit); x.e.setAttribute("r", r3((4 + 5 * lit) * U)); bk += r3(lit);
    });
    return r3(grow) + ":" + r3(th) + ":" + bk;
  };
}
/* An art-deco fan behind the head: gold rays drawing out from behind it, long and short, two arcs closing over them;
   then still. */
function gdFan(deco, b, word, P) {
  var g = G.head, W = D.W, cx = g.x, cy = Math.max(word.top + word.h, g.top + g.w * .55), R = clamp(Math.max(W * .62, cy - D.H * .01), W * .5, W * .9);
  var y0 = Math.max(0, cy - R), h = cy - y0 + 4 * U, c = cy - y0, r0 = Math.max(g.w * .62, W * .14);
  gdBox(deco, 0, y0, W, h);
  var svg = gdSvg(deco, W, h), rays = [], N = 21;
  for (var i = 0; i < N; i++) {
    var a = Math.PI + Math.PI * (i + .5) / N, long = i % 2 === 0, r1 = R * (long ? 1 : .8);
    var e = svgEl("path", { d: "M" + r3(cx + Math.cos(a) * r0) + " " + r3(c + Math.sin(a) * r0) + "L" + r3(cx + Math.cos(a) * r1) + " " + r3(c + Math.sin(a) * r1), stroke: long ? P.a : "rgba(255,236,205,.5)", "stroke-width": r3((long ? 2.4 : 1.5) * U), "stroke-linecap": "round", fill: "none" }, svg);
    rays.push({ e: e, len: r1 - r0, d: Math.abs(i - (N - 1) / 2) / ((N - 1) / 2) });
  }
  var arcs = [.5, .66].map(function (k) { var p = svgEl("path", { d: gdArc(cx, c, R * k, Math.PI * 1.01, Math.PI * 1.99), fill: "none", stroke: "rgba(255,236,205,.42)", "stroke-width": r3(1.5 * U) }, svg); return { e: p, len: p.getTotalLength() }; });
  return function (lt) {
    var key = "";
    rays.forEach(function (x) { var d = E.out(clamp((lt - .05 - x.d * .35) / .5)); gdDraw(x.e, x.len, d); key += r3(d); });
    arcs.forEach(function (x, i) { var d = E.inOut(clamp((lt - .35 - i * .12) / .6)); gdDraw(x.e, x.len, d); key += ":" + r3(d); });
    return key;
  };
}
/* A dial over the head: its arc and ticks coming in, then the needle swinging up from behind the head to a reading
   (to the figure's, as it lands), overshooting and settling. */
function gdDial(deco, b, word, P, num) {
  var g = G.head, W = D.W, R = clamp(g.w * 1.25, W * .34, W * .46), cx = clamp(g.x, R + 24 * U, W - R - 24 * U), cy = Math.max(word.top + word.h * .95, g.top + g.w * .5);
  var y0 = Math.max(0, cy - R - 30 * U), h = cy + 10 * U - y0, c = cy - y0, a0 = Math.PI * 1.08, a1 = Math.PI * 1.92;
  gdBox(deco, 0, y0, W, h);
  var svg = gdSvg(deco, W, h);
  var pt = function (a, r) { return [cx + Math.cos(a) * r, c + Math.sin(a) * r]; };
  var outer = svgEl("path", { d: gdArc(cx, c, R, a0, a1), fill: "none", stroke: P.a, "stroke-width": r3(2.4 * U) }, svg), outerLen = outer.getTotalLength();
  var inner = svgEl("path", { d: gdArc(cx, c, R * .8, a0, a1), fill: "none", stroke: "rgba(255,236,205,.35)", "stroke-width": r3(1.3 * U) }, svg), innerLen = inner.getTotalLength();
  var ticks = [], T = 40;
  for (var i = 0; i <= T; i++) {
    var a = a0 + (a1 - a0) * i / T, major = i % 5 === 0, p1 = pt(a, R - 6 * U), p2 = pt(a, R - (major ? 34 : 18) * U);
    ticks.push(svgEl("path", { d: "M" + r3(p1[0]) + " " + r3(p1[1]) + "L" + r3(p2[0]) + " " + r3(p2[1]), stroke: major ? "#FFF3DC" : "rgba(255,236,205,.55)", "stroke-width": r3((major ? 2.6 : 1.3) * U), "stroke-linecap": "round" }, svg));
  }
  var needle = svgEl("path", { fill: P.hi }, svg), tip = svgEl("circle", { r: r3(6 * U), fill: "#FFF6E2" }, svg);
  var reading = num ? .8 : .62 + rnd(b.id + 9) * .26, w2 = 4.5 * U, from = num ? 0 : .05;
  return function (lt) {
    gdDraw(outer, outerLen, E.inOut(clamp(lt / .55))); gdDraw(inner, innerLen, E.inOut(clamp((lt - .1) / .55)));
    var tk = clamp((lt - .08) / .5);
    ticks.forEach(function (e, i) { e.style.opacity = r3(clamp(tk * (T + 10) - i)); });
    // A spring: up past the reading, back, and still by about a second in.
    var s = Math.max(0, lt - .25), k = s <= 0 ? 0 : 1 - Math.exp(-4.6 * s) * Math.cos(7.2 * s), v = from + (reading - from) * (s > 1.5 ? 1 : k);
    var a = a0 + (a1 - a0) * clamp(v, 0, 1.04), q = pt(a, R * .97), n1 = pt(a + Math.PI / 2, w2), n2 = pt(a - Math.PI / 2, w2);
    needle.setAttribute("d", "M" + r3(n1[0]) + " " + r3(n1[1]) + "L" + r3(q[0]) + " " + r3(q[1]) + "L" + r3(n2[0]) + " " + r3(n2[1]) + "Z");
    tip.setAttribute("cx", r3(q[0])); tip.setAttribute("cy", r3(q[1]));
    var on = clamp((lt - .2) / .15); needle.style.opacity = r3(on); tip.style.opacity = r3(on);
    return r3(tk) + ":" + r3(v);
  };
}
/* Gold confetti falling through the top of the frame, gone by maxY. f(-1) hides it. */
function gdConfetti(b, P, maxY) {
  var box = el("div", "gd-conf"); gdBox(box, 0, 0, D.W, maxY);
  var cols = ["#FFF1C9", P.hi, P.a, P.lo, "#F7D88A"], bits = [];
  for (var i = 0; i < 70; i++) {
    var e = el("i", "", box), w = (10 + rnd(b.id * 31 + i) * 12) * U, hgt = w * (rnd(i * 7 + 3) > .5 ? .5 : 1);
    e.style.width = r3(w) + "px"; e.style.height = r3(hgt) + "px"; e.style.background = cols[i % cols.length];
    if (hgt === w) e.style.borderRadius = "50%";
    bits.push({ e: e, x: rnd(b.id * 13 + i * 3) * D.W, d: rnd(i * 11 + 1) * .9, v: (260 + rnd(i * 5 + 2) * 300) * U, sw: (14 + rnd(i * 17) * 26) * U, ph: rnd(i * 23) * 6, spin: 200 + rnd(i * 29) * 420 });
  }
  return function (lt) {
    if (lt < 0) { hide(box); return ""; }
    show(box, 1);
    var any = false;
    bits.forEach(function (x) {
      var s = lt - .3 - x.d, y = -20 * U + x.v * s;
      if (s <= 0 || y > maxY) { x.e.style.opacity = 0; return; }
      any = true;
      x.e.style.opacity = r3(clamp((maxY - y) / (maxY * .3)));
      x.e.style.transform = "translate(" + r3(x.x + Math.sin(s * 3 + x.ph) * x.sw) + "px," + r3(y) + "px) rotate(" + r3(s * x.spin) + "deg) scaleX(" + r3(Math.cos(s * 5 + x.ph)) + ")";
    });
    // Each bit's place is a function of the time alone: the time is the key while any is falling.
    return any ? "c" + r3(lt) : "";
  };
}

/* The dusk over the top of the frame while the words are up, so cream reads on any wall: warm black fading out below
   the lowest the words sit, a faint gold glow at its top. One for the whole edit, held through a breath between
   words (export: part "shade", at a quarter of the size; the person is cut out in front of it then). */
function gdShade() {
  var ws = (D.beats || []).filter(function (b) { return b.kind === "big" && b.z !== "front"; }).sort(function (a, c) { return a.start - c.start; });
  if (!ws.length) return;
  var low = 0;
  ws.forEach(function (b) { var h = b.head || D.head, top = (h.top !== undefined && h.top !== null ? h.top : h.y - h.w * .62 * D.W / D.H); low = Math.max(low, top); });
  var solid = clamp(low + .045, .1, .62), fade = Math.min(1, solid + .15);
  var e = el("div", "gd-veil"); e.style.height = r3(D.H) + "px";
  e.style.background = "radial-gradient(ellipse 70% " + r3(solid * 60) + "% at 50% 0%,rgba(233,180,100,.13),rgba(233,180,100,0) 80%),linear-gradient(180deg,rgba(12,9,6,.93) 0%,rgba(12,9,6,.88) " + r3(solid * 100) + "%,rgba(12,9,6,.42) " + r3((solid + fade) / 2 * 100) + "%,rgba(12,9,6,0) " + r3(fade * 100) + "%)";
  hide(e);
  items.push(function (t) {
    var o = 0;
    ws.forEach(function (b, i) {
      var n = ws[i + 1], end = n && n.start - b.end < 1.2 ? n.start : b.end;
      var l = life(t, b.start, end, .4, .34); if (l) o = Math.max(o, E.out(l.p) * l.q);
    });
    o = r3(o); if (o <= 0) { hide(e); return ""; }
    show(e, o); return "v" + o;
  });
}

/* A soft dark shade behind a caption line, fading out on every side (no box), so it reads on light or busy footage.
   rgb: the shade's colour. Gilded's and Velvet's captions. */
function capShade(box, line, rgb) {
  var lr = line.getBoundingClientRect(), br = box.getBoundingClientRect(), h = lr.height;
  var s = el("i", "", box);
  s.style.cssText = "position:absolute;z-index:-1;left:" + r3(lr.left - br.left - h * 1.3) + "px;top:" + r3(lr.top - br.top - h * .95) + "px;width:" + r3(lr.width + h * 2.6) + "px;height:" + r3(h * 2.9) + "px;background:radial-gradient(closest-side,rgba(" + rgb + ",.5),rgba(" + rgb + ",.24) 58%,rgba(" + rgb + ",0))";
}

/* Captions: a few words in spaced capitals, each in as it's said, the strong word big in gold italic serif among them. */
function gdSay(b) {
  var items = b.items || [], c = D.captions || { top: .655, bottom: .745 }, P = gdPal(b);
  var box = el("div", "gd-say"); box.style.left = r3(D.W * .04) + "px"; box.style.width = r3(D.W * .92) + "px";
  var line = el("div", "gd-line", box), ws = [], hasKey = false;
  items.forEach(function (it, i) {
    if (i) line.appendChild(document.createTextNode(" "));
    var w = el("span", it.key ? "w gd-acc" : "w", line); w.textContent = it.key ? it.text.toLowerCase() : it.text;
    if (it.key) { w.style.color = P.a; hasKey = true; }
    ws.push({ e: w, at: it.at, k: Boolean(it.key) });
  });
  fit(line, D.W * .9, D.W * (hasKey ? .036 : .041), D.W * .024, line);
  var hgt = box.getBoundingClientRect().height, top = c.top * D.H, room = (c.bottom - c.top) * D.H;
  box.style.top = r3(top + Math.max(0, (room - hgt) / 2)) + "px";
  capShade(box, line, "12,8,4");
  return function (t) {
    var l = life(t, b.start, b.end, .2, .14); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var key = r3(l.q);
    ws.forEach(function (w) {
      var a = E.out(clamp((t - w.at + .04) / (w.k ? .32 : .16)));
      w.e.style.opacity = r3(a);
      w.e.style.transform = w.k ? "translateY(" + r3((1 - a) * 14 * U) + "px) scale(" + r3(1.1 - .1 * a) + ")" : "translateY(" + r3((1 - a) * 10 * U) + "px)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* A full-screen drawing's iris: a gold-rimmed circle opening from the middle onto the flat cover (the lit backdrop is a
   still under it from 0.4 s, and the cover fades off it), closing again at the end. Returns f(t) -> {lt, te, key} or
   null, and sets the container's clip. */
function gdIris(sc, b, flat) {
  // The circle never quite covers the corners: once it would, the clip is the full frame less its cut corner (a frame
  // with no transparent pixel at all is saved without alpha, and FFmpeg stops on the format change).
  var W = D.W, H = D.H, cx = W / 2, cy = H * .46, full = Math.sqrt(cx * cx + Math.max(cy, H - cy) * Math.max(cy, H - cy)), Rmax = full + 6;
  var ring = el("div", "gd-iris"), P = gdPal(b);
  ring.style.border = r3(Math.max(2, 3 * U)) + "px solid " + P.hi;
  ring.style.boxShadow = "0 0 " + r3(22 * U) + "px rgba(" + P.rgb + ",.75),inset 0 0 " + r3(14 * U) + "px rgba(" + P.rgb + ",.5)";
  hide(ring);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .42); if (!l) { hide(sc); hide(ring); return null; }
    show(sc, 1);
    var lt = l.t, te = (1 - l.q) * .42;
    var open = E.inOut(clamp(lt / .36)) * (1 - E.inOut(clamp((te - .1) / .3))), r = Rmax * open;
    var clip = r >= full - 3 ? gdCorner() : "circle(" + r3(r) + "px at " + r3(cx) + "px " + r3(cy) + "px)";
    sc.style.clipPath = clip;
    var ro = open > .002 && open < .999 ? clamp((1 - open) * 4) : 0;
    if (ro > .002) { show(ring, r3(ro)); gdBox(ring, cx - r, cy - r, 2 * r, 2 * r); } else hide(ring);
    var fo = te > 0 ? clamp(te / .1) : 1 - clamp((lt - .48) / .12);
    if (fo > .002) { flat.style.visibility = "visible"; flat.style.opacity = r3(fo); } else flat.style.visibility = "hidden";
    return { lt: lt, te: te, fade: 1 - clamp(te / .14), key: clip + ":" + r3(ro) + ":" + r3(fo) };
  };
}

/* A full-screen scene: a small line between two stars, a stacked cream headline gilded once by the light, a pill with
   the line after it; or a gold figure counting up; or the end card, its button and gold confetti. */
function gdScene(b) {
  var W = D.W, H = D.H, P = gdPal(b);
  var sc = el("div", "gd-scene"); gdBox(sc, 0, 0, W, H);
  var flat = el("div", "gd-flat", sc);
  var stack = el("div", "gd-stack", sc); stack.style.left = r3(W * .06) + "px"; stack.style.width = r3(W * .88) + "px";
  var parts = [], golds = [], count = null;
  function kicker(text) {
    var k = el("div", "gd-kick", stack); k.style.color = P.hi;
    k.innerHTML = GD_STAR + "<span></span>" + GD_STAR; k.querySelector("span").textContent = text;
    fit(k, W * .84, W * .034, W * .022, k);
    parts.push({ e: k, at: .22, dy: 16 }); return k;
  }
  if (b.value) {
    if (b.kicker) kicker(b.kicker);
    var bx = el("div", "gd-big", stack), ns = el("span", "gd-goldtext", bx); ns.textContent = b.value; ns.style.backgroundImage = gdGold(P);
    fit(bx, W * .86, W * .52, W * .16, ns);
    bx.style.marginTop = r3(W * .02) + "px";
    golds.push(ns); parts.push({ e: bx, at: .28, dy: 50, track: true });
    count = counter(ns, b, .85);
  } else {
    if (b.kicker) kicker(b.kicker);
    var hd = el("div", "gd-head", stack), hs = el("span", "gd-goldtext", hd); hs.textContent = b.text.toUpperCase();
    hs.style.backgroundImage = "linear-gradient(100deg,rgba(255,214,140,0) 40%,rgba(255,206,120,.95) 50%,rgba(255,214,140,0) 60%),linear-gradient(180deg,#FFF9EC 0%,#F6EBD3 55%,#E6CC98 100%)";
    fitHeading(hd, hs, W * .88, W * (b.icon ? .22 : .32), W * .1, H * (b.icon ? .28 : .26));
    hd.style.marginTop = r3(W * .022) + "px";
    golds.push(hs); parts.push({ e: hd, at: .3, dy: 50, track: true });
    if (b.tail) {
      var pl = el("div", "gd-pill gd-glass", stack); gdRim(pl, "inset 0 0 0 1px rgba(" + P.rgb + ",.55)");
      var st = el("span", "st", pl); st.innerHTML = GD_STAR; st.style.color = P.hi;
      var tx = el("span", "tx", pl); tx.textContent = b.tail;
      fit(pl, W * .82, W * .05, W * .03, pl);
      pl.style.marginTop = r3(W * .05) + "px";
      parts.push({ e: pl, at: .55, dy: 22 });
    }
    if (b.icon) {
      var go = el("div", "gd-go", stack); go.innerHTML = icon(b.icon) || icon("arrow");
      go.style.background = gdCoin(P); go.style.boxShadow = "0 0 1.1em rgba(" + P.rgb + ",.6),inset 0 -.12em .25em rgba(80,40,0,.35)";
      go.style.fontSize = r3(W * .085) + "px"; go.style.marginTop = r3(W * .055) + "px";
      parts.push({ e: go, at: .58, dy: 24, go: true });
    }
  }
  var hh = stack.getBoundingClientRect().height;
  stack.style.top = r3(H * .46 - hh / 2) + "px";
  var iris = gdIris(sc, b, flat);
  var conf = b.icon ? gdConfetti(b, P, H * .62) : null;
  if (conf) conf(-1);
  return function (t) {
    var s = iris(t); if (!s) { if (conf) conf(-1); return ""; }
    var lt = s.lt, key = s.key;
    parts.forEach(function (p) {
      var a = E.out(clamp((lt - p.at) / (p.track ? .55 : .38)));
      p.e.style.opacity = r3(a * s.fade);
      var tf = "translateY(" + r3((1 - a) * p.dy * U) + "px)";
      if (p.track) { p.e.style.letterSpacing = r3(.1 * (1 - a) + .015) + "em"; tf += " scale(" + r3(1.05 - .05 * a) + ")"; }
      if (p.go) { var pulse = Math.sin(clamp((lt - 1.1) / .6) * Math.PI); tf += " scale(" + r3(1 + .05 * pulse) + ")"; key += ":" + r3(pulse); }
      p.e.style.transform = tf;
      key += ":" + r3(a);
    });
    var sw = E.inOut(clamp((lt - .6) / .9));
    golds.forEach(function (c) { c.style.backgroundPosition = r3(140 - sw * 185) + "% 0,0 0"; });
    key += ":" + r3(sw);
    if (count) key += ":" + count(lt - .3);
    if (conf) { if (s.te > 0) conf(-1); else key += ":" + conf(lt); }
    return key;
  };
}

/* A scene's lit backdrop, a still under it: warm black, a broad gold light (from below, or from a top corner), a faint
   art-deco fan and grain. */
function gdBackdrop() {
  var W = D.W, H = D.H, v = (D.variant || 0) % 2, P = GD_PAL[v];
  var bk = el("div", "gd-back"); gdBox(bk, 0, 0, W, H);
  el("div", "", bk).style.background = v ? "linear-gradient(170deg,#150F09,#0B0805 55%,#100A06)" : "linear-gradient(180deg,#0A0705,#0D0906 60%,#151009)";
  el("div", "", bk).style.background = v
    ? "radial-gradient(ellipse 75% 40% at 86% 6%,rgba(" + P.rgb + ",.34),rgba(" + P.rgb + ",0) 72%),radial-gradient(ellipse 80% 38% at 8% 98%,rgba(" + P.rgb + ",.24),rgba(" + P.rgb + ",0) 70%),radial-gradient(ellipse 62% 24% at 50% 46%,rgba(" + P.rgb + ",.1),rgba(" + P.rgb + ",0) 70%)"
    : "radial-gradient(ellipse 95% 44% at 50% 106%,rgba(" + P.rgb + ",.44),rgba(" + P.rgb + ",0) 72%),radial-gradient(ellipse 60% 30% at 14% -4%,rgba(" + P.rgb + ",.16),rgba(" + P.rgb + ",0) 70%),radial-gradient(ellipse 62% 24% at 50% 46%,rgba(" + P.rgb + ",.11),rgba(" + P.rgb + ",0) 70%)";
  // The fan, from below the frame (or its top corner), barely there.
  var svg = gdSvg(bk, W, H), fx = v ? W * 1.02 : W / 2, fy = v ? -H * .02 : H * 1.03, R = H * 1.1;
  for (var i = 0; i < 28; i++) {
    var a = (v ? Math.PI * .5 : Math.PI) + (v ? Math.PI * .5 : Math.PI) * (i + .5) / 28 + (v ? 0 : 0);
    svgEl("path", { d: "M" + r3(fx) + " " + r3(fy) + "L" + r3(fx + Math.cos(a) * R) + " " + r3(fy + Math.sin(a) * R), stroke: "rgba(" + P.rgb + ",.06)", "stroke-width": r3(2 * U) }, svg);
  }
  var gs = gdSvg(bk, W, H), f = svgEl("filter", { id: "gdgrain" + v, x: 0, y: 0, width: "100%", height: "100%" }, svgEl("defs", {}, gs));
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: r3(.9 / Math.max(.5, U)), numOctaves: 2, seed: 7 + v, stitchTiles: "stitch" }, f);
  svgEl("feColorMatrix", { type: "matrix", values: "0 0 0 0 1  0 0 0 0 .92  0 0 0 0 .8  0 0 0 .09 0" }, f);
  svgEl("rect", { width: "100%", height: "100%", filter: "url(#gdgrain" + v + ")" }, gs);
  el("div", "", bk).style.background = "radial-gradient(ellipse 90% 75% at 50% 46%,rgba(0,0,0,0) 50%,rgba(0,0,0,.55) 100%)";
}

/* A page flying over: the iris opens onto warm black, and a tall glass app page flies up into it, tilted back in 3D,
   lands and holds: a bar, the line in italic serif over its headline in gold, its rows (the items, as they're said)
   switching on, a slider, tiles; then it flies on up and away as the iris closes. */
function gdPage(b) {
  var W = D.W, H = D.H, P = gdPal(b);
  var sc = el("div", "gd-scene"); gdBox(sc, 0, 0, W, H);
  var flat = el("div", "gd-flat", sc);
  var stage = el("div", "gd-stage", sc); gdBox(stage, 0, 0, W, H);
  stage.style.perspective = r3(H * 1.05) + "px"; stage.style.perspectiveOrigin = "50% 18%";
  var pw = W * .8, page = el("div", "gd-page", stage); page.style.width = r3(pw) + "px"; page.style.fontSize = r3(W * .033) + "px";
  var bar = el("div", "gd-bar", page), logo = el("span", "gd-logo", bar); logo.innerHTML = icon(b.icon) || GD_STAR; logo.style.background = gdCoin(P);
  [3.2, 2.4, 2.8].forEach(function (w) { el("i", "", bar).style.width = w + "em"; });
  el("span", "sp", bar); var bt = el("i", "bt", bar); bt.style.background = "rgba(" + P.rgb + ",.85)";
  var hero = el("div", "gd-hero", page), reveal = [];
  if (b.kicker) { var pk = el("div", "gd-pk", hero), pks = el("span", "", pk); pks.textContent = b.kicker; fit(pk, pw * .86, W * .045, W * .026, pks); reveal.push({ e: pk, at: .55 }); }
  var ph = el("div", "gd-ph", hero), hs = el("span", "gd-goldtext", ph); hs.textContent = b.text.toUpperCase(); hs.style.backgroundImage = gdGold(P);
  fit(ph, pw * .86, W * .15, W * .06, hs); reveal.push({ e: ph, at: .62 });
  if (b.tail) { var pt = el("div", "gd-pt", hero), pts = el("span", "", pt); pts.textContent = b.tail; fit(pt, pw * .86, W * .031, W * .022, pts); reveal.push({ e: pt, at: .72 }); }
  var rows = el("div", "gd-rows", page), list = (b.items && b.items.length ? b.items : [null, null, null]), rs = [];
  list.forEach(function (it, i) {
    var r = el("div", "gd-row", rows), dt = el("span", "dt", r); dt.style.background = i ? "rgba(255,236,205,.35)" : P.a;
    if (it) { var rt = el("span", "rt", r); rt.textContent = it.text; } else { var sk = el("span", "rt", r); el("i", "sk", sk).style.width = (46 + rnd(b.id * 3 + i) * 34) + "%"; }
    var tg = el("span", "tg", r), kn = el("b", "", tg);
    rs.push({ e: r, tg: tg, kn: kn, rel: it ? it.at - b.start : .8 + i * .14 });
  });
  var sl = el("div", "gd-slide", page), fl = el("div", "fl", sl), kn2 = el("div", "kn", sl); fl.style.background = "linear-gradient(90deg,rgba(" + P.rgb + ",.4)," + P.a + ")";
  kn2.style.boxShadow = "0 0 0 2px " + P.a + ",0 0 .8em rgba(" + P.rgb + ",.8)";
  var tiles = el("div", "gd-tiles", page);
  ["bolt", "star", "heart"].forEach(function (n, i) {
    var tl = el("div", "gd-tile", tiles); tl.style.background = "linear-gradient(" + (150 + i * 20) + "deg,rgba(" + P.rgb + "," + (.34 - i * .08) + "),rgba(255,236,205,.03))";
    var s = el("span", "", tl); s.innerHTML = GD_STAR; s.style.background = gdCoin(P);
  });
  var ph0 = page.getBoundingClientRect().height, top = Math.max(H * .1, H * .47 - ph0 * .52);
  page.style.left = r3((W - pw) / 2) + "px"; page.style.top = r3(top) + "px";
  var iris = gdIris(sc, b, flat), sw0 = .9;
  return function (t) {
    var s = iris(t); if (!s) return "";
    var lt = s.lt, p = E.out5(clamp((lt - .1) / (GD_LAND - .1))), x = E.inOut(clamp(s.te / .42));
    var ty = (1 - p) * H * .8 - x * H * .85, rx = 46 - 32 * p + 22 * x, rz = (1 - p) * -7, sc2 = .88 + .12 * p;
    page.style.transform = "translateY(" + r3(ty) + "px) rotateX(" + r3(rx) + "deg) rotateZ(" + r3(rz) + "deg) scale(" + r3(sc2) + ")";
    page.style.opacity = r3(clamp(lt / .2) * (1 - x));
    var key = s.key + ":" + r3(p) + ":" + r3(x);
    reveal.forEach(function (r) { var a = E.out(clamp((lt - r.at) / .4)); r.e.style.opacity = r3(a); r.e.style.transform = "translateY(" + r3((1 - a) * 16 * U) + "px)"; key += ":" + r3(a); });
    var sw = E.inOut(clamp((lt - sw0) / .9)); hs.style.backgroundPosition = r3(140 - sw * 185) + "% 0,0 0"; key += ":" + r3(sw);
    rs.forEach(function (r) {
      var a = E.out(clamp((lt - r.rel + .05) / .3)), on = clamp((lt - r.rel - .15) / .2);
      r.e.style.opacity = r3(.35 + .65 * a);
      r.tg.style.background = on > .5 ? P.a : "rgba(255,236,205,.16)"; r.kn.style.transform = "translateX(" + r3(on * 1) + "em)";
      key += ":" + r3(a) + r3(on);
    });
    var k = E.inOut(clamp((lt - 1) / .7)); fl.style.width = r3(12 + 60 * k) + "%"; kn2.style.left = r3(12 + 60 * k) + "%"; key += ":" + r3(k);
    return key;
  };
}

/* A chip of dark glass with a gold rim: a gold icon, the words (the accent in gold italic serif), a gold figure;
   sliding in from its side and settling. */
function gdChip(b) {
  var P = gdPal(b), e = el("div", "gd-chip gd-glass" + (b.icon ? "" : " noic"));
  e.style.setProperty("--g", P.rgb);
  gdRim(e, "inset 0 0 0 1px rgba(" + P.rgb + ",.6)");
  if (b.icon) { var ic = el("span", "gd-ic", e); ic.innerHTML = icon(b.icon); ic.style.background = gdCoin(P); }
  if (b.value) { var v = el("span", "gd-val", e); v.textContent = b.value; v.style.color = P.hi; }
  var tx = el("span", "", e); words(tx, b.text, b.accent, "gd-it");
  var acc = tx.querySelector(".gd-it"); if (acc) acc.style.color = P.hi;
  var sheen = el("div", "gd-sheen", e);
  e.style.fontSize = r3(D.W * .042) + "px";
  fit(e, D.W * .84, D.W * .042, D.W * .027, e);
  place(e, b.slot === "behind" ? "chest" : b.slot);
  var from = b.slot === "left" ? -1 : 1;
  return function (t) {
    var l = life(t, b.start, b.end, .5, .26); if (!l) { hide(e); return ""; }
    var p = E.out5(l.p), o = clamp(l.t / .18) * l.q;
    show(e, r3(o));
    e.style.transform = "translateX(" + r3((1 - p) * from * 70 * U) + "px) translateY(" + r3(-(1 - l.q) * 18 * U) + "px)";
    var sw = E.inOut(clamp((l.t - .3) / .75));
    sheen.style.backgroundPosition = r3(120 - sw * 140) + "% 0";
    return r3(o) + ":" + r3(p) + ":" + r3(sw);
  };
}

/* A deck of glass cards: each item dealt on top as it's said, its number in gold; the cards before it step back. */
function gdCards(b) {
  var W = D.W, items = b.items || [], P = gdPal(b);
  var e = el("div", "gd-deck"); e.style.width = r3(W * .76) + "px"; e.style.fontSize = r3(W * .042) + "px";
  if (b.text) { var tt = el("div", "gd-dt", e); tt.textContent = b.text; tt.style.color = P.hi; }
  var holder = el("div", "gd-dh", e), cards = [];
  items.forEach(function (it, i) {
    var c = el("div", "gd-card gd-glass", holder); gdRim(c, "inset 0 0 0 1px rgba(" + P.rgb + ",.45)");
    var n = el("span", "gd-cn", c); n.textContent = (i < 9 ? "0" : "") + (i + 1); n.style.color = P.hi;
    var tx = el("span", "gd-ct", c); tx.textContent = it.text;
    cards.push(c);
  });
  var ch = cards.length ? cards[0].getBoundingClientRect().height : 0, step = ch * .3;
  holder.style.height = r3(ch + step * Math.max(0, items.length - 1)) + "px";
  fit(e, W * .84, W * .042, W * .028, e);
  ch = cards.length ? cards[0].getBoundingClientRect().height : 0; step = ch * .3;
  holder.style.height = r3(ch + step * Math.max(0, items.length - 1)) + "px";
  place(e, "chest"); gdLow(e);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(e); return ""; }
    var o = clamp(l.t / .2) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3(-(1 - l.q) * 20 * U) + "px)";
    var k = -1; items.forEach(function (it, i) { if (t >= it.at - .05) k = i; });
    var key = r3(o) + ":" + k;
    cards.forEach(function (c, i) {
      if (i > k) { c.style.opacity = 0; return; }
      var a = E.out5(clamp((t - items[i].at + .05) / .38)), depth = k - i, d = depth - (i === k ? 0 : 1 - E.out(clamp((t - items[k].at + .05) / .38)));
      c.style.opacity = r3(clamp(a * 1.6) * (depth ? clamp(1 - depth * .28) : 1));
      c.style.transform = "translateY(" + r3(-Math.max(0, d) * step + (1 - a) * 46 * U) + "px) scale(" + r3(1 - Math.max(0, d) * .055) + ")";
      c.style.zIndex = String(10 + i);
      key += ":" + r3(a) + "," + r3(d);
    });
    return key;
  };
}

/* Rows of figures going back in perspective; one in front lights gold, a ring opening round it; the count over them. */
function gdCrowd(b) {
  var W = D.W, P = gdPal(b), e = el("div", "gd-crowd"), gw = W * .78, rows = [9, 8, 7], scales = [.58, .76, 1], cell = gw / 7.4, gh = cell * 2.3;
  var count = null;
  if (b.value) { var nb = el("div", "num", e), ns = el("span", "gd-goldtext", nb); ns.textContent = b.value; ns.style.backgroundImage = gdGold(P); nb.style.fontSize = r3(W * .16) + "px"; fit(nb, W * .8, W * .16, W * .08, ns); count = counter(ns, b, .8); }
  var holder = el("div", "", e); holder.style.position = "relative"; holder.style.width = r3(gw) + "px"; holder.style.height = r3(gh) + "px";
  var svg = gdSvg(holder, gw, gh), figs = [], lit = null, k = 0;
  rows.forEach(function (n, r) {
    var s = scales[r], y = gh * (.22 + r * .3), span = gw * (.62 + r * .19), x0 = (gw - span) / 2;
    for (var i = 0; i < n; i++) {
      var cx = x0 + span * (i + .5) / n, sz = cell * .36 * s, g2 = svgEl("g", {}, svg);
      svgEl("circle", { cx: r3(cx), cy: r3(y - sz * .62), r: r3(sz * .36) }, g2);
      svgEl("path", { d: "M" + r3(cx - sz * .72) + " " + r3(y + sz * .95) + "C" + r3(cx - sz * .72) + " " + r3(y + sz * .02) + " " + r3(cx - sz * .4) + " " + r3(y - sz * .12) + " " + r3(cx) + " " + r3(y - sz * .12) + "C" + r3(cx + sz * .4) + " " + r3(y - sz * .12) + " " + r3(cx + sz * .72) + " " + r3(y + sz * .02) + " " + r3(cx + sz * .72) + " " + r3(y + sz * .95) + "Z" }, g2);
      g2.setAttribute("fill", "rgba(246,236,214," + r3(.6 + r * .15) + ")");
      var f = { g: g2, c: [cx, y], k: k++ };
      if (r === 2 && i === 4) lit = f;
      figs.push(f);
    }
  });
  var ring = svgEl("circle", { cx: r3(lit.c[0]), cy: r3(lit.c[1]), r: r3(cell * .4), fill: "none", stroke: P.hi, "stroke-width": r3(2.4 * U) }, svg);
  if (b.text) { var lb = el("div", "lab", e); lb.textContent = b.text; lb.style.fontSize = r3(W * .034) + "px"; fit(lb, W * .84, W * .034, W * .022, lb); }
  place(e, "chest"); gdLow(e); backShade(e, "12,8,4", .62);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q, key = r3(o) + ":" + r3(p);
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 36 * U - (1 - l.q) * 18 * U) + "px)";
    figs.forEach(function (f) {
      var a = E.backS(clamp((l.t - f.k * .012) / .3));
      f.g.style.opacity = r3(clamp(a * 1.5));
      f.g.setAttribute("transform", "translate(" + r3(f.c[0] * (1 - a)) + " " + r3(f.c[1] * (1 - a)) + ") scale(" + r3(a) + ")");
      key += r3(a);
    });
    var on = E.out(clamp((l.t - .75) / .25)), pulse = clamp((l.t - .75) / .8);
    lit.g.setAttribute("fill", on > .5 ? P.hi : "rgba(246,236,214,.9)");
    lit.g.style.filter = on > .5 ? "drop-shadow(0 0 " + r3(10 * U) + "px rgba(" + P.rgb + ",.95))" : "none";
    ring.style.opacity = r3(on * (1 - pulse)); ring.setAttribute("r", r3(cell * (.36 + .55 * E.out(pulse))));
    key += ":" + r3(on) + ":" + r3(pulse);
    if (count) key += ":" + count(l.t - .2);
    return key;
  };
}

/* A glass card of gold bars rising one after another to the value (falling, for a negative one), the value counting
   with the last bar. */
function gdChart(b) {
  var W = D.W, P = gdPal(b), neg = /^\s*[-−]/.test(b.value || "");
  var card = el("div", "gd-chart gd-glass"); card.style.fontSize = r3(W * .034) + "px"; card.style.width = r3(W * .7) + "px";
  gdRim(card, "inset 0 0 0 1px rgba(" + P.rgb + ",.5)");
  var row = el("div", "row", card), lab = el("div", "lab", row), nb = el("div", "num", row), ns = el("span", "gd-goldtext", nb);
  lab.textContent = b.text || ""; ns.textContent = b.value; ns.style.backgroundImage = gdGold(P);
  if (!b.text) lab.style.display = "none";
  var cw = W * .7 - W * .034 * .95 * 2 - 2, ch = W * .17, n = 6;
  var plot = el("div", "", card); plot.style.position = "relative"; plot.style.height = r3(ch) + "px";
  var svg = gdSvg(plot, cw, ch), bars = [], gap = cw * .045, bw = (cw - gap * (n - 1)) / n;
  svgEl("path", { d: "M0 " + r3(ch - 1) + "H" + r3(cw), stroke: "rgba(255,236,205,.3)", "stroke-width": 1 }, svg);
  for (var i = 0; i < n; i++) {
    var u = i / (n - 1), v = .22 + .7 * Math.pow(u, 1.3) + (i && i < n - 1 ? (rnd(b.id * 7 + i) - .5) * .12 : 0), hh = ch * .94 * (neg ? 1.12 - v : v);
    var last = i === n - 1, r = svgEl("rect", { x: r3(i * (bw + gap)), width: r3(bw), rx: r3(bw * .16), fill: last ? P.a : "rgba(246,236,214,.26)" }, svg);
    if (last) r.style.filter = "drop-shadow(0 0 " + r3(8 * U) + "px rgba(" + P.rgb + ",.8))";
    bars.push({ e: r, h: hh });
  }
  place(card, "chest"); gdLow(card);
  var count = counter(ns, b, .95);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(card); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q, key = r3(o) + ":" + r3(p);
    show(card, r3(o));
    card.style.transform = "translateY(" + r3((1 - p) * 40 * U - (1 - l.q) * 20 * U) + "px) scale(" + r3(.95 + .05 * p) + ")";
    bars.forEach(function (x, i) {
      var g = E.out(clamp((l.t - .3 - i * .12) / .45)), h = Math.max(1, x.h * g);
      x.e.setAttribute("y", r3(ch - 1 - h)); x.e.setAttribute("height", r3(h));
      key += r3(g);
    });
    key += ":" + count(l.t - .3);
    return key;
  };
}
`;

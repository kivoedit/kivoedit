/**
 * Chrome's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, place, zone, metrics, bigLife, counter...). Pure: no Node imports.
 *
 *  big    the chrome word behind the head: condensed silver, a light running across it, and around it an anamorphic
 *         light along its horizon, a gauge arcing over the head, or a dotted globe turning behind it
 *  say    its captions, low: a few words in small capitals, the strong word in italic serif under them
 *  scene  a full-screen cutaway on dark ribbed glass, opening like blinds: a small line, a chrome headline, a line
 *         in italic serif (or a chrome number counting up; or the call to action with a button)
 *  chip   smoked glass with a hairline edge and a silver icon, tilted, floating
 *  chart  a glass card whose line climbs (or falls) to the value, counting with it
 *  steps  a glass slider whose knob moves through the items as they're said
 *  crowd  a crowd of figures, one of them lit blue and joined to the others by lines
 *
 * Every frame is computed from t (no clocks), and what's still (a scene's hold, a slider between items) returns the
 * same key, so the capture reuses the frame.
 */

import { CHART_DRAW, CROWD_LIGHT } from "../design";

export const CHROME_CSS = String.raw`
/* Chrome */
.cr-chrome{display:inline-block;color:transparent;-webkit-background-clip:text;background-clip:text;background-repeat:no-repeat;background-size:280% 100%,100% 100%;background-position:130% 0,0 0;
  background-image:linear-gradient(102deg,rgba(255,255,255,0) 41%,rgba(255,255,255,.95) 50%,rgba(255,255,255,0) 59%),linear-gradient(180deg,#FFFFFF 0%,#F1F3F6 14%,#C4CBD3 33%,#7E8895 46%,#242830 49.5%,#3A3F48 52.5%,#9B8676 60%,#E7CDB6 73%,#FFF5EC 84%,#CDD1D6 100%)}
.cr-chrome.cool{background-image:linear-gradient(102deg,rgba(255,255,255,0) 41%,rgba(255,255,255,.95) 50%,rgba(255,255,255,0) 59%),linear-gradient(180deg,#FFFFFF 0%,#F1F4F8 14%,#C3CBD6 33%,#7C8899 46%,#21262F 49.5%,#363D49 52.5%,#7891B2 60%,#C4D9F2 73%,#F0F6FF 84%,#C9CFD8 100%)}
.cr-word{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.9;white-space:nowrap}
.cr-word .cr-chrome{filter:drop-shadow(0 .006em 0 rgba(255,255,255,.55)) drop-shadow(0 .014em .004em rgba(12,14,18,.8)) drop-shadow(0 .07em .12em rgba(0,0,0,.4))}
.cr-deco{left:0;pointer-events:none}
.cr-say{text-align:center;color:#fff;line-height:1;background:rgba(0,0,0,.55);border-radius:.6em;padding:.35em .5em;backdrop-filter:blur(6px)}
.cr-caps{font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:.17em;text-transform:uppercase;white-space:nowrap;line-height:1.3;text-shadow:0 1px 2px rgba(0,0,0,.62),0 2px 16px rgba(0,0,0,.5)}
.cr-caps>span{display:inline-block;padding-left:.17em}
.cr-acc{font-family:'Instrument Serif','Noto Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;white-space:nowrap;line-height:1.08;letter-spacing:-.012em;text-shadow:0 2px 4px rgba(0,0,0,.38),0 6px 28px rgba(0,0,0,.5)}
.cr-acc>span{display:inline-block;padding:0 .08em}
.cr-say .w{display:inline-block}
.cr-glass{background:linear-gradient(180deg,rgba(255,255,255,.17),rgba(255,255,255,.03) 44%,rgba(255,255,255,0) 56%,rgba(255,255,255,.05)),repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0,rgba(255,255,255,.07) 1px,rgba(255,255,255,0) 1px,rgba(255,255,255,0) 7px),linear-gradient(135deg,rgba(52,55,63,.8),rgba(17,19,24,.86));border:1px solid rgba(255,255,255,.26);box-shadow:0 .45em 1.1em rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.42),inset 0 -1px 0 rgba(0,0,0,.4)}
.cr-sheen{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:inherit;background:linear-gradient(105deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.2) 48%,rgba(255,255,255,0) 58%);background-size:300% 100%;background-repeat:no-repeat;pointer-events:none}
.cr-chip{display:flex;align-items:center;gap:.52em;padding:.4em .95em .4em .4em;border-radius:.7em;color:#fff;font-family:'Inter','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.1;letter-spacing:-.005em}
.cr-chip.noic{padding-left:.95em}
.cr-ic{flex:none;width:1.6em;height:1.6em;border-radius:50%;padding:.34em;color:#141A22;background:radial-gradient(circle at 34% 28%,#FFFFFF 0%,#EEF1F4 30%,#A9B3BE 70%,#727D8A 100%);box-shadow:0 0 .55em rgba(77,163,255,.6),0 0 0 1px rgba(255,255,255,.5),inset 0 -.1em .2em rgba(0,0,0,.25)}
.cr-ic svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.cr-it{font-family:'Instrument Serif','Noto Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;font-size:1.14em;letter-spacing:0}
.cr-val{font-family:'Anton','Noto Sans Devanagari';font-weight:400;font-size:1.3em;letter-spacing:.01em;line-height:1}
.cr-card{padding:.7em .85em .55em;border-radius:.75em;color:#fff;font-family:'Inter','Noto Sans Devanagari'}
.cr-card .row{display:flex;align-items:flex-end;justify-content:space-between;gap:.6em;margin-bottom:.35em}
.cr-card .lab{font-weight:600;font-size:.82em;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.78);line-height:1.25;padding-bottom:.35em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-card .num{font-family:'Anton','Noto Sans Devanagari';font-size:2.5em;line-height:1;white-space:nowrap;filter:drop-shadow(0 .03em 0 rgba(0,0,0,.6))}
.cr-plot{position:relative}
.cr-steps{padding:.6em .9em .7em;border-radius:.9em;color:#fff;font-family:'Inter','Noto Sans Devanagari'}
.cr-steps .t{font-weight:600;font-size:.78em;letter-spacing:.2em;text-transform:uppercase;color:rgba(255,255,255,.72);text-align:center;margin-bottom:.55em;white-space:nowrap}
.cr-track{position:relative;height:.5em;border-radius:1em;background:linear-gradient(180deg,rgba(0,0,0,.45),rgba(255,255,255,.08));box-shadow:inset 0 1px 2px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.12)}
.cr-fill{position:absolute;left:0;top:0;height:100%;border-radius:1em}
.cr-stop{position:absolute;top:50%;width:.62em;height:.62em;margin:-.31em 0 0 -.31em;border-radius:50%;background:#2A2E35;border:2px solid rgba(255,255,255,.35)}
.cr-knob{position:absolute;top:50%;width:1.25em;height:1.25em;margin:-.625em 0 0 -.625em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFFFFF 0%,#E3EEFF 32%,#7DB8FF 70%,#2F7DE0 100%);box-shadow:0 0 0 2px rgba(255,255,255,.6),0 0 1em rgba(77,163,255,.9),0 .2em .5em rgba(0,0,0,.5)}
.cr-labs{position:relative;height:1.5em;margin-top:.55em}
.cr-labs div{position:absolute;top:0;font-weight:600;white-space:nowrap;text-align:center;line-height:1.2}
.cr-crowd{display:flex;flex-direction:column;align-items:center;color:#fff;font-family:'Inter','Noto Sans Devanagari'}
.cr-crowd .num{font-family:'Anton','Noto Sans Devanagari';line-height:1;white-space:nowrap;filter:drop-shadow(0 .03em 0 rgba(0,0,0,.55)) drop-shadow(0 .1em .2em rgba(0,0,0,.4))}
.cr-crowd .lab{font-weight:600;letter-spacing:.18em;text-transform:uppercase;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 12px rgba(0,0,0,.5);margin-top:.5em}
.cr-scene{left:0;top:0;overflow:hidden}
.cr-back{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}
.cr-back>div{position:absolute;left:0;top:0;width:100%;height:100%}
.cr-back .bg{background:linear-gradient(118deg,#2C2621 0%,#2C2621 47%,#181614 47%,#181614 100%)}
.cr-back.cool .bg{background:linear-gradient(118deg,#252930 0%,#252930 47%,#14161A 47%,#14161A 100%)}
.cr-back .lit{background:radial-gradient(ellipse 72% 32% at 50% 46%,rgba(255,138,61,.22),rgba(255,138,61,0) 70%),linear-gradient(118deg,rgba(255,196,150,.15) 0%,rgba(255,196,150,0) 42%)}
.cr-back.cool .lit{background:radial-gradient(ellipse 72% 32% at 50% 46%,rgba(77,163,255,.22),rgba(77,163,255,0) 70%),linear-gradient(118deg,rgba(196,220,255,.13) 0%,rgba(196,220,255,0) 42%)}
.cr-back .vig{background:radial-gradient(ellipse 88% 72% at 50% 46%,rgba(0,0,0,0) 52%,rgba(0,0,0,.58) 100%)}
.cr-stack{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff}
.cr-kick{display:flex;align-items:center;gap:.9em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:.34em;text-transform:uppercase;white-space:nowrap;color:#FFD2B0;line-height:1.2}
.cr-scene.cool .cr-kick{color:#CFE3FF}
.cr-kick i{display:block;width:2.2em;height:1px;background:currentColor;opacity:.7}
.cr-kick span{padding-left:.34em}
.cr-head{font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.94;white-space:nowrap;filter:drop-shadow(0 .012em 0 rgba(0,0,0,.7)) drop-shadow(0 .06em .1em rgba(0,0,0,.45))}
.cr-head .cr-chrome{display:inline;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.cr-tail{font-family:'Instrument Serif','Noto Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;color:#F6EEE7;line-height:1.1;white-space:nowrap;text-shadow:0 .05em .3em rgba(0,0,0,.5)}
.cr-scene.cool .cr-tail{color:#EEF4FF}
.cr-big{font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:1;white-space:nowrap;filter:drop-shadow(0 .012em 0 rgba(0,0,0,.7)) drop-shadow(0 .06em .12em rgba(0,0,0,.45))}
.cr-go{display:flex;align-items:center;justify-content:center;width:1.9em;height:1.9em;border-radius:50%;color:#fff}
.cr-go svg{width:52%;height:52%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
`;

export const CHROME_JS = String.raw`
/* ---------- Chrome ---------- */
var CR_WARM = "#FF8A3D", CR_BLUE = "#4DA3FF", CHART_DRAW = ${CHART_DRAW}, CROWD_LIGHT = ${CROWD_LIGHT};
function crCool(b) { return (b.variant || 0) % 2 === 1; }
function crAcc(b) { return crCool(b) ? CR_BLUE : CR_WARM; }
function crRgb(b) { return crCool(b) ? "77,163,255" : "255,138,61"; }
function crBox(e, x, y, w, h) { e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px"; e.style.width = r3(w) + "px"; e.style.height = r3(h) + "px"; }
function crSvg(parent, w, h) { return svgEl("svg", { width: r3(w), height: r3(h), viewBox: "0 0 " + r3(w) + " " + r3(h) }, parent); }
function crArc(cx, cy, r, a0, a1) {
  var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
  return "M" + r3(x0) + " " + r3(y0) + "A" + r3(r) + " " + r3(r) + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + r3(x1) + " " + r3(y1);
}
/* A label's words, its accent word in italic serif. */
function crWords(c, text, accent) { words(c, text, accent, "cr-it"); }
/* Draws a path in from its start: d 0..1. */
function crDraw(p, len, d) { p.setAttribute("stroke-dasharray", r3(len) + " " + r3(len + 2)); p.setAttribute("stroke-dashoffset", r3(len * (1 - d))); }

function chrome(b) {
  switch (b.kind) {
    case "big": return crWord(b);
    case "say": return crSay(b);
    case "scene": return crScene(b);
    case "chip": return crChip(b);
    case "chart": return crChart(b);
    case "steps": return crSteps(b);
    case "crowd": return crCrowd(b);
  }
  return null;
}

/* The chrome word: rising from behind the head as its letters close in, the light running across it once, and its
   lines drawing around it (by tone: a light along its horizon, a gauge over the head, a dotted globe). */
function crWord(b) {
  var g = G.head, A = metrics("Anton", 400), cool = crCool(b), way = (b.tone || 0) % 3;
  var deco = el("div", "cr-deco");
  var box = el("div", "cr-word"), span = el("span", "cr-chrome" + (cool ? " cool" : ""), box); span.textContent = b.text;
  var floor = D.H * .03, room = Math.max(D.H * .05, g.top - floor);
  // Big, the head over the lower part of its letters (45%, up to half when the head is high in the frame): the person
  // in front of it is the look.
  var size = fit(box, D.W * .86, clamp(room / (A.cap * .88), D.W * .1, D.W * .34), D.W * .08, span);
  var capH = size * A.cap, letters = Math.max(floor, g.top - capH * .88); // <=12% behind head, 86% width cap
  box.style.top = r3(letters - size * capTop(A, .9)) + "px";
  var word = { top: letters, h: capH, w: span.getBoundingClientRect().width };
  deco.style.filter = "drop-shadow(0 0 " + r3(5 * U) + "px rgba(" + crRgb(b) + ",.9)) drop-shadow(0 0 " + r3(16 * U) + "px rgba(" + crRgb(b) + ",.45))";
  var drawDeco = way === 0 ? crStreak(deco, b, word) : way === 1 ? crGauge(deco, b, word) : crGlobe(deco, b, word);
  var rise = Math.min(capH * .32, 110 * U);
  return function (t) {
    var l = bigLife("chrome", b, t); if (!l) { hide(box); hide(deco); return ""; }
    var p = E.out5(l.p), o = l.o, sw = E.inOut(clamp((l.t - .2) / .8));
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - p) * rise + (1 - l.q) * -16 * U) + "px) scale(" + r3(1.05 - .05 * p) + ")";
    box.style.letterSpacing = r3(.09 * (1 - p) + .004) + "em";
    span.style.backgroundPosition = r3(130 - sw * 165) + "% 0,0 0";
    show(deco, r3(o));
    var dk = drawDeco(l.t);
    G.shadeO = Math.max(G.shadeO, o);
    return r3(o) + ":" + r3(p) + ":" + r3(sw) + ":" + dk;
  };
}
/* An anamorphic light along the word's horizon: a bright core opening out from behind the letters to the frame's
   edges, a glint at each end of the word; then still (the same key, so the capture reuses the frame). */
function crStreak(deco, b, word) {
  var W = D.W, rgb = crRgb(b), mid = word.top + word.h * .5, h = Math.max(word.h * .9, 120 * U), c = h / 2;
  crBox(deco, 0, mid - c, W, h);
  var core = el("div", "", deco), hw = Math.max(2, 3 * U);
  core.style.cssText = "position:absolute;left:0;width:100%;top:" + r3(c - hw / 2) + "px;height:" + r3(hw) + "px;border-radius:" + r3(hw) + "px;" +
    "background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,228,206,.9) 22%,#FFFFFF 50%,rgba(255,228,206,.9) 78%,rgba(255,255,255,0));" +
    "box-shadow:0 0 " + r3(8 * U) + "px rgba(" + rgb + ",.95),0 0 " + r3(26 * U) + "px rgba(" + rgb + ",.55)";
  var haze = el("div", "", deco), hh = Math.max(word.h * .34, 40 * U);
  haze.style.cssText = "position:absolute;left:" + r3(W * .04) + "px;width:" + r3(W * .92) + "px;top:" + r3(c - hh / 2) + "px;height:" + r3(hh) + "px;border-radius:50%;" +
    "background:radial-gradient(closest-side,rgba(" + rgb + ",.42),rgba(" + rgb + ",0))";
  var glints = [-1, 1].map(function (side) {
    var gl = el("div", "", deco), s = Math.max(28 * U, word.h * .3);
    gl.style.cssText = "position:absolute;width:" + r3(s) + "px;height:" + r3(s) + "px;left:" + r3(W / 2 + side * (word.w / 2 + 6 * U) - s / 2) + "px;top:" + r3(c - s / 2) + "px;" +
      "background:radial-gradient(closest-side,#FFFFFF,rgba(255,255,255,.55) 18%,rgba(" + rgb + ",.35) 40%,rgba(" + rgb + ",0));" +
      "clip-path:polygon(50% 0,56% 44%,100% 50%,56% 56%,50% 100%,44% 56%,0 50%,44% 44%)";
    return gl;
  });
  return function (lt) {
    var open = E.out(clamp((lt - .06) / .7)), hold = clamp((lt - .3) / .9);
    core.style.transform = "scaleX(" + r3(open) + ")"; core.style.opacity = r3(clamp(open * 3) * (1 - .3 * hold));
    haze.style.transform = "scaleX(" + r3(.4 + .6 * open) + ")"; haze.style.opacity = r3(clamp(open * 2) * (1 - .45 * hold));
    var tw = clamp((lt - .35) / .5), sp = Math.sin(tw * Math.PI);
    glints.forEach(function (gl, i) { var k = clamp(sp * 1.2 - i * .15); gl.style.opacity = r3(k); gl.style.transform = "scale(" + r3(.4 + .8 * k) + ") rotate(" + r3(tw * 45) + "deg)"; });
    return r3(open) + ":" + r3(hold) + ":" + r3(tw);
  };
}
/* A gauge arcing over the head: its ticks coming in, a bright arc running to a reading, a dot riding its end. */
function crGauge(deco, b, word) {
  var g = G.head, R = clamp(g.w * 1.05, D.W * .3, D.W * .43), cx = clamp(g.x, R + 30 * U, D.W - R - 30 * U), cy = Math.max(word.top + word.h * .85, g.top + g.w * .45);
  var y0 = Math.max(0, cy - R - 60 * U), h = cy + 30 * U - y0;
  crBox(deco, 0, y0, D.W, h);
  var svg = crSvg(deco, D.W, h), acc = crAcc(b), c = cy - y0, a0 = Math.PI * 1.08, a1 = Math.PI * 1.92;
  var pt = function (a, r) { return [cx + Math.cos(a) * r, c + Math.sin(a) * r]; };
  var base = svgEl("path", { d: crArc(cx, c, R, a0, a1), fill: "none", stroke: "rgba(255,255,255,.4)", "stroke-width": r3(1.6 * U) }, svg);
  var baseLen = base.getTotalLength();
  var ticks = [], N = 30;
  for (var i = 0; i <= N; i++) {
    var a = a0 + (a1 - a0) * i / N, big = i % 5 === 0, p1 = pt(a, R + 12 * U), p2 = pt(a, R + (big ? 38 : 24) * U);
    ticks.push(svgEl("path", { d: "M" + r3(p1[0]) + " " + r3(p1[1]) + "L" + r3(p2[0]) + " " + r3(p2[1]), stroke: big ? "#fff" : "rgba(255,255,255,.55)", "stroke-width": r3((big ? 2.6 : 1.4) * U), "stroke-linecap": "round" }, svg));
  }
  var prog = svgEl("path", { fill: "none", stroke: acc, "stroke-width": r3(6 * U), "stroke-linecap": "round" }, svg);
  var dot = svgEl("circle", { r: r3(8 * U), fill: "#fff" }, svg);
  var reading = .62 + rnd(b.id + 3) * .3;
  return function (lt) {
    crDraw(base, baseLen, E.inOut(clamp(lt / .5)));
    var tk = clamp((lt - .05) / .55);
    ticks.forEach(function (e, i) { e.style.opacity = r3(clamp(tk * (N + 8) - i)); });
    var pr = E.out(clamp((lt - .3) / 1)) * reading, a = a0 + (a1 - a0) * Math.max(.002, pr), p = pt(a, R);
    prog.setAttribute("d", crArc(cx, c, R, a0, a));
    dot.setAttribute("cx", r3(p[0])); dot.setAttribute("cy", r3(p[1]));
    var on = clamp((lt - .3) / .15); prog.style.opacity = r3(on); dot.style.opacity = r3(on);
    return r3(tk) + ":" + r3(pr);
  };
}
/* A globe of dots turning behind the head, a bright ring tilted around it. */
function crGlobe(deco, b, word) {
  var g = G.head, R = clamp(g.w * .95, D.W * .26, D.W * .4), cx = g.x, cy = Math.max(word.top + word.h * .5, g.top + g.w * .3);
  var y0 = Math.max(0, cy - R * 1.05 - 20 * U), h = cy + R * 1.05 + 20 * U - y0, c = cy - y0;
  crBox(deco, 0, y0, D.W, h);
  var svg = crSvg(deco, D.W, h), acc = crAcc(b), dots = [], lat = 8, lon = 24, tilt = -.42;
  for (var i = 1; i <= lat; i++) for (var j = 0; j < lon; j++) dots.push({ phi: -Math.PI / 2 + Math.PI * i / (lat + 1), th: j / lon * Math.PI * 2 + (i % 2) * Math.PI / lon, e: svgEl("circle", { r: 1, fill: "#fff" }, svg) });
  var ring = svgEl("ellipse", { cx: r3(cx), cy: r3(c), rx: r3(R * 1.32), ry: r3(R * .24), fill: "none", stroke: acc, "stroke-width": r3(2.4 * U), transform: "rotate(-12 " + r3(cx) + " " + r3(c) + ")" }, svg);
  var ringLen = ring.getTotalLength();
  return function (lt) {
    var rot = lt * .5, grow = E.out(clamp(lt / .7));
    dots.forEach(function (d, k) {
      var x = Math.cos(d.phi) * Math.sin(d.th + rot), y = Math.sin(d.phi), z = Math.cos(d.phi) * Math.cos(d.th + rot);
      var y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
      d.e.setAttribute("cx", r3(cx + x * R * grow)); d.e.setAttribute("cy", r3(c + y2 * R * grow));
      d.e.setAttribute("r", r3((z2 > 0 ? 2.5 + z2 : 1.3) * U));
      d.e.style.opacity = r3((z2 > 0 ? .55 + .4 * z2 : .22) * clamp(grow * 1.6 - rnd(k) * .6));
    });
    crDraw(ring, ringLen, E.inOut(clamp((lt - .15) / .8)));
    return r3(lt);
  };
}

/* Captions: a few words in small capitals, the strong word big in italic serif under them, each word in as it's said. */
function crSay(b) {
  var items = b.items || [], c = D.captions || { top: .78, bottom: .9 }; // single bottom karaoke baseline
  var keyIt = null, caps = [];
  items.forEach(function (it) { if (it.key) keyIt = it; else caps.push(it); });
  var box = el("div", "cr-say");
  box.style.left = r3(D.W * .07) + "px"; box.style.width = r3(D.W * .86) + "px";
  var ws = [], l1 = null, i1 = null, l2 = null, i2 = null;
  if (caps.length) {
    l1 = el("div", "cr-caps", box); i1 = el("span", "", l1);
    caps.forEach(function (it, i) { if (i) i1.appendChild(document.createTextNode(" ")); var w = el("span", "w", i1); w.textContent = it.text; ws.push({ e: w, at: it.at, k: false }); });
    fit(l1, D.W * .86, D.W * (keyIt ? .043 : .052), D.W * .028, i1);
  }
  if (keyIt) {
    l2 = el("div", "cr-acc", box); i2 = el("span", "w", l2); i2.textContent = keyIt.text.toLowerCase();
    ws.push({ e: i2, at: keyIt.at, k: true });
    fit(l2, D.W * .86, D.W * .13, D.W * .07, i2);
  }
  var hgt = box.getBoundingClientRect().height, top = c.top * D.H, room = (c.bottom - c.top) * D.H;
  box.style.top = r3(top + Math.max(0, (room - hgt) / 2)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .2, .14); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var key = r3(l.q);
    ws.forEach(function (w) {
      var a = E.out(clamp((t - w.at + .04) / (w.k ? .3 : .16)));
      w.e.style.opacity = r3(a);
      w.e.style.transform = w.k ? "translateY(" + r3((1 - a) * 18 * U) + "px) scale(" + r3(1.08 - .08 * a) + ")" : "translateY(" + r3((1 - a) * 12 * U) + "px)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* A full-screen scene on dark ribbed glass: it opens like blinds, its words come in, the light runs across the chrome
   once; then it holds still (the same key, so the capture reuses the frame) until it closes. */
function crScene(b) {
  var W = D.W, H = D.H, cool = crCool(b), n = 9;
  var sc = el("div", "cr-scene" + (cool ? " cool" : "")); crBox(sc, 0, 0, W, H);
  // The blinds: the backdrop's glass unlit (flat colours and hard-edged ribs, cheap to capture); the lit backdrop is a
  // still under this drawing (lookDrawings), which this fades off once it's in.
  var flat = crBackdrop(sc, cool, false);
  var stack = el("div", "cr-stack", sc); stack.style.left = r3(W * .07) + "px"; stack.style.width = r3(W * .86) + "px";
  var parts = [], chromes = [], num = null, count = null;
  function kicker(text) {
    var k = el("div", "cr-kick", stack); el("i", "", k); var s = el("span", "", k); s.textContent = text; el("i", "", k);
    fit(k, W * .84, W * .036, W * .024, k);
    parts.push({ e: k, at: .2, dy: 18 }); return k;
  }
  if (b.value) {
    if (b.kicker) kicker(b.kicker);
    var bx = el("div", "cr-big", stack); num = el("span", "cr-chrome" + (cool ? " cool" : ""), bx); num.textContent = b.value;
    fit(bx, W * .86, W * .5, W * .16, num);
    bx.style.marginTop = r3(W * .01) + "px";
    chromes.push(num); parts.push({ e: bx, at: .26, dy: 46, track: true });
    count = counter(num, b, .9);
  } else {
    if (b.kicker) kicker(b.kicker);
    var hd = el("div", "cr-head", stack), hs = el("span", "cr-chrome" + (cool ? " cool" : ""), hd); hs.textContent = b.text.toUpperCase();
    var room = H * (b.icon ? .3 : .26);
    fitHeading(hd, hs, W * .88, W * (b.icon ? .2 : .3), W * .1, room);
    hd.style.marginTop = r3(W * .018) + "px";
    chromes.push(hs); parts.push({ e: hd, at: .28, dy: 46, track: true });
    if (b.tail) {
      var tl = el("div", "cr-tail", stack), ts = el("span", "", tl); ts.textContent = b.tail;
      fit(tl, W * .84, W * .085, W * .045, ts);
      tl.style.marginTop = r3(W * .03) + "px";
      parts.push({ e: tl, at: .5, dy: 20 });
    }
    if (b.icon) {
      var go = el("div", "cr-go cr-glass", stack); go.innerHTML = icon(b.icon) || icon("arrow");
      go.style.fontSize = r3(W * .085) + "px"; go.style.marginTop = r3(W * .05) + "px";
      parts.push({ e: go, at: .55, dy: 24, go: true });
    }
  }
  var ticks = el("div", "", stack); ticks.style.cssText = "display:flex;gap:" + r3(W * .012) + "px;justify-content:center;margin-top:" + r3(W * .06) + "px";
  for (var ti = 0; ti < 10; ti++) { var tk = el("i", "", ticks); tk.style.cssText = "display:block;width:" + r3(W * .045) + "px;height:" + r3(W * .008) + "px;border-radius:99px;background:rgba(255,255,255," + (ti < 7 ? ".85" : ".25") + ")"; }
  parts.push({ e: ticks, at: .55, dy: 14 });
  var hh = stack.getBoundingClientRect().height;
  stack.style.top = r3(H * .5 - hh / 2) + "px"; // centred + ticks fill lower frame
  function blinds(k) {
    var w = W / n, d = "";
    for (var i = 0; i < n; i++) {
      var s = k(i); if (s <= 0) continue;
      var x0 = i * w + w * (1 - s) / 2, x1 = Math.min(W, x0 + w * s + .6);
      // The first strip's top corner stays cut (2 px), so no frame is fully opaque: Chrome saves one with no
      // transparency as a PNG without alpha, and a drawing whose frames change format midway makes FFmpeg rebuild the
      // final pass there (the edit stopped at the first such frame).
      d += (i ? "M" + r3(x0) + " 0H" : "M" + r3(x0) + " 2L" + r3(x0 + 2) + " 0H") + r3(x1) + "V" + H + "H" + r3(x0) + "Z";
    }
    return d ? "path('" + d + "')" : "inset(50% 50%)";
  }
  return function (t) {
    var l = life(t, b.start, b.end, .4, .42); if (!l) { hide(sc); return ""; }
    show(sc, 1);
    var lt = l.t, te = (1 - l.q) * .42;
    var fo = te > 0 ? clamp(te / .1) : 1 - clamp((lt - .48) / .12);
    if (fo > .002) { flat.style.visibility = "visible"; flat.style.opacity = r3(fo); } else flat.style.visibility = "hidden";
    var clip = blinds(function (i) {
      var open = E.inOut(clamp((lt - i * .02) / .22)), close = E.inOut(clamp((te - .1 - (n - 1 - i) * .018) / .2));
      return open * (1 - close);
    });
    sc.style.clipPath = clip;
    var fade = 1 - clamp(te / .14), key = clip + ":" + r3(fade) + ":" + r3(fo);
    parts.forEach(function (p) {
      var a = E.out(clamp((lt - p.at) / (p.track ? .5 : .35)));
      p.e.style.opacity = r3(a * fade);
      var tf = "translateY(" + r3((1 - a) * p.dy * U) + "px)";
      if (p.track) { p.e.style.letterSpacing = r3(.08 * (1 - a) + .004) + "em"; tf += " scale(" + r3(1.06 - .06 * a) + ")"; }
      if (p.go) { var nudge = Math.sin(clamp((lt - 1.1) / .5) * Math.PI) * 10 * U; tf += " translateX(" + r3(nudge) + "px)"; key += ":" + r3(nudge); }
      p.e.style.transform = tf;
      key += ":" + r3(a);
    });
    var sw = E.inOut(clamp((lt - .55) / .85));
    chromes.forEach(function (c) { c.style.backgroundPosition = r3(130 - sw * 165) + "% 0,0 0"; });
    key += ":" + r3(sw);
    if (count) key += ":" + count(lt - .3);
    return key;
  };
}

/* A scene's backdrop: dark glass split on a diagonal, with vertical ribs; lit (the still under a scene): a warm (or
   cool) light behind its words, a soft light from the top corner and a vignette, each rib rolling the light a little. */
function crBackdrop(parent, cool, lit) {
  var bk = el("div", "cr-back" + (cool ? " cool" : ""), parent);
  if (parent === root) crBox(bk, 0, 0, D.W, D.H);
  el("div", "bg", bk);
  var rp = Math.max(12, Math.round(24 * U)), gw = r3(Math.max(2, 3 * U));
  el("div", "", bk).style.background = "repeating-linear-gradient(90deg,rgba(255,255,255,.085) 0px,rgba(255,255,255,.085) 1px,rgba(0,0,0,.22) 1px,rgba(0,0,0,.22) " + gw + "px,rgba(0,0,0,0) " + gw + "px,rgba(0,0,0,0) " + rp + "px)";
  if (lit) {
    el("div", "", bk).style.background = "repeating-linear-gradient(90deg,rgba(255,255,255,0) 0px,rgba(255,255,255,.04) " + r3(rp * .45) + "px,rgba(255,255,255,0) " + rp + "px)";
    el("div", "lit", bk); el("div", "vig", bk);
  }
  return bk;
}

/* A chip of smoked glass: a silver icon, the words (its accent in italic serif), a chrome value; tilted, floating. */
function crChip(b) {
  var e = el("div", "cr-chip cr-glass" + (b.icon ? "" : " noic"));
  if (b.icon) { var ic = el("span", "cr-ic", e); ic.innerHTML = icon(b.icon); }
  // A number's figure first, in chrome, then its label ("20%  into savings first").
  if (b.value) { var v = el("span", "cr-val cr-chrome" + (crCool(b) ? " cool" : ""), e); v.textContent = b.value; }
  var tx = el("span", "", e); crWords(tx, b.text, b.accent);
  var sheen = el("div", "cr-sheen", e);
  e.style.fontSize = r3(D.W * .044) + "px";
  fit(e, D.W * .84, D.W * .044, D.W * .028, e);
  place(e, b.slot === "behind" ? "chest" : b.slot);
  var rot = ((b.tone || 0) % 2 ? 1 : -1) * (2.2 + rnd(b.id + 1) * 2.2);
  return function (t) {
    var l = life(t, b.start, b.end, .5, .26); if (!l) { hide(e); return ""; }
    var p = E.backS(l.p), o = clamp(l.t / .16) * l.q, bob = Math.sin(l.t * 1.7) * 5 * U;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 44 * U + bob - (1 - l.q) * 22 * U) + "px) rotate(" + r3(rot * (.3 + .7 * p)) + "deg) scale(" + r3(.9 + .1 * p) + ")";
    var sw = E.inOut(clamp((l.t - .25) / .7));
    sheen.style.backgroundPosition = r3(120 - sw * 140) + "% 0";
    return r3(o) + ":" + r3(p) + ":" + r3(bob) + ":" + r3(sw);
  };
}

/* A glass card whose line climbs (falls, for a negative value) to the value as it counts. */
function crChart(b) {
  var W = D.W, acc = crAcc(b), id = "c" + b.id, neg = /^\s*[-−]/.test(b.value || "");
  var card = el("div", "cr-card cr-glass"); card.style.fontSize = r3(W * .034) + "px"; card.style.width = r3(W * .7) + "px";
  var row = el("div", "row", card), lab = el("div", "lab", row), nb = el("div", "num", row), ns = el("span", "cr-chrome" + (crCool(b) ? " cool" : ""), nb);
  lab.textContent = b.text || ""; ns.textContent = b.value;
  if (!b.text) lab.style.display = "none";
  var pad = W * .034 * .85 * 2, cw = W * .7 - pad - 2, ch = W * .24;
  var plot = el("div", "cr-plot", card); plot.style.height = r3(ch) + "px";
  var svg = crSvg(plot, cw, ch), defs = svgEl("defs", {}, svg);
  var ag = svgEl("linearGradient", { id: id + "a", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  svgEl("stop", { offset: "0", "stop-color": acc, "stop-opacity": ".42" }, ag); svgEl("stop", { offset: "1", "stop-color": acc, "stop-opacity": "0" }, ag);
  var lg = svgEl("linearGradient", { id: id + "l", x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  svgEl("stop", { offset: "0", "stop-color": acc, "stop-opacity": ".55" }, lg); svgEl("stop", { offset: ".7", "stop-color": acc }, lg); svgEl("stop", { offset: "1", "stop-color": "#FFFFFF" }, lg);
  var cp = svgEl("clipPath", { id: id + "c" }, defs), cr = svgEl("rect", { x: 0, y: -10, width: 0, height: ch + 20 }, cp);
  for (var gi = 1; gi <= 3; gi++) svgEl("path", { d: "M0 " + r3(ch * gi / 4) + "H" + r3(cw), stroke: "rgba(255,255,255,.09)", "stroke-width": 1 }, svg);
  // A climb with a little give in it, ending on the value at the right edge.
  var pts = [], m = 9, padY = ch * .12;
  for (var i = 0; i < m; i++) {
    var u = i / (m - 1), rise = Math.pow(u, 1.6) * .82 + u * .1 + (i && i < m - 1 ? (rnd(b.id * 7 + i) - .5) * .16 : 0);
    var v = neg ? 1 - rise : rise;
    pts.push([cw * u, padY + (ch - padY * 2) * (1 - clamp(v, 0, 1))]);
  }
  var d = "M" + r3(pts[0][0]) + " " + r3(pts[0][1]);
  for (var k = 0; k < m - 1; k++) {
    var p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m - 1, k + 2)];
    d += "C" + r3(p1[0] + (p2[0] - p0[0]) / 6) + " " + r3(p1[1] + (p2[1] - p0[1]) / 6) + " " + r3(p2[0] - (p3[0] - p1[0]) / 6) + " " + r3(p2[1] - (p3[1] - p1[1]) / 6) + " " + r3(p2[0]) + " " + r3(p2[1]);
  }
  var area = svgEl("path", { d: d + "L" + r3(cw) + " " + r3(ch) + "L0 " + r3(ch) + "Z", fill: "url(#" + id + "a)", "clip-path": "url(#" + id + "c)" }, svg);
  var line = svgEl("path", { d: d, fill: "none", stroke: "url(#" + id + "l)", "stroke-width": r3(5 * U), "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
  line.style.filter = "drop-shadow(0 0 " + r3(6 * U) + "px rgba(" + crRgb(b) + ",.8))";
  var len = line.getTotalLength(), end = pts[m - 1];
  var ring = svgEl("circle", { cx: r3(end[0]), cy: r3(end[1]), r: r3(9 * U), fill: "none", stroke: acc, "stroke-width": r3(2 * U) }, svg);
  var dot = svgEl("circle", { cx: r3(end[0]), cy: r3(end[1]), r: r3(7 * U), fill: "#fff" }, svg);
  dot.style.filter = "drop-shadow(0 0 " + r3(8 * U) + "px " + acc + ")";
  place(card, "chest");
  var count = counter(ns, b, CHART_DRAW - .25);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(card); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q, dr = E.inOut(clamp((l.t - .25) / (CHART_DRAW - .25)));
    show(card, r3(o));
    card.style.transform = "translateY(" + r3((1 - p) * 40 * U - (1 - l.q) * 20 * U) + "px) scale(" + r3(.94 + .06 * p) + ")";
    crDraw(line, len, dr);
    cr.setAttribute("width", r3(cw * dr + 2));
    var land = clamp((l.t - CHART_DRAW) / .5), on = l.t >= CHART_DRAW - .02 ? 1 : 0;
    dot.style.opacity = on; dot.setAttribute("r", r3((7 + 4 * Math.sin(land * Math.PI)) * U));
    ring.style.opacity = r3(on * (1 - land)); ring.setAttribute("r", r3((9 + 26 * E.out(land)) * U));
    var c = count(l.t - .25);
    return r3(o) + ":" + r3(p) + ":" + r3(dr) + ":" + r3(land) + ":" + c;
  };
}

/* A glass slider: a knob moving to each item as it's said, the track lighting up behind it. */
function crSteps(b) {
  var W = D.W, items = b.items || [], n = Math.max(1, items.length), acc = crAcc(b);
  var e = el("div", "cr-steps cr-glass"), w = W * .86; e.style.width = r3(w) + "px"; e.style.fontSize = r3(W * .036) + "px";
  if (b.text) { var tt = el("div", "t", e); tt.textContent = b.text; }
  var track = el("div", "cr-track", e), fill = el("div", "cr-fill", track);
  fill.style.background = "linear-gradient(90deg,rgba(" + crRgb(b) + ",.35)," + acc + ")";
  fill.style.boxShadow = "0 0 .6em rgba(" + crRgb(b) + ",.7)";
  var labs = el("div", "cr-labs", e), stops = [], names = [];
  var inner = w - W * .036 * .9 * 2, edge = inner / (n * 2), xs = [];
  items.forEach(function (it, i) {
    var x = n === 1 ? inner / 2 : edge + (inner - edge * 2) * i / (n - 1); xs.push(x);
    var s = el("div", "cr-stop", track); s.style.left = r3(x) + "px"; stops.push(s);
    var lb = el("div", "", labs); lb.textContent = it.text; names.push(lb);
  });
  var knob = el("div", "cr-knob", track);
  // Labels sized so each fits its column.
  var col = inner / n - W * .012, px = W * .036;
  names.forEach(function (lb) { var lw = lb.getBoundingClientRect().width; if (lw > col) px = Math.min(px, W * .036 * col / lw); });
  px = Math.max(W * .022, px);
  names.forEach(function (lb, i) { lb.style.fontSize = r3(px) + "px"; var lw = lb.getBoundingClientRect().width; lb.style.left = r3(clamp(xs[i] - lw / 2, 0, inner - lw)) + "px"; });
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 40 * U - (1 - l.q) * 20 * U) + "px)";
    var k = -1; items.forEach(function (it, i) { if (t >= it.at - .03) k = i; });
    var x = xs[0] || 0, glow = 0;
    if (k >= 0) {
      var m = E.inOut(clamp((t - items[k].at + .03) / .36));
      x = k ? xs[k - 1] + (xs[k] - xs[k - 1]) * m : xs[0];
      glow = k ? 1 : m;
    }
    knob.style.left = r3(x) + "px";
    knob.style.opacity = r3(.45 + .55 * glow);
    fill.style.width = r3(Math.max(0, x)) + "px";
    stops.forEach(function (s, i) {
      var on = i <= k && xs[i] <= x + 1;
      s.style.background = on ? acc : "#2A2E35"; s.style.borderColor = on ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.35)";
    });
    names.forEach(function (lb, i) { lb.style.opacity = i === k ? 1 : i < k ? .62 : .36; lb.style.textShadow = i === k ? "0 0 .5em rgba(" + crRgb(b) + ",.8)" : "none"; });
    return r3(o) + ":" + r3(p) + ":" + k + ":" + r3(x);
  };
}

/* A crowd of figures: they come in, one lights up blue and lines run from it to a few others. */
function crCrowd(b) {
  var W = D.W, e = el("div", "cr-crowd"), cols = 6, rows = 2, gw = W * .74, cell = gw / cols, gh = cell * 1.1 * rows;
  var num = null, count = null;
  if (b.value) { var nb = el("div", "num", e); num = el("span", "cr-chrome cool", nb); num.textContent = b.value; nb.style.fontSize = r3(W * .15) + "px"; fit(nb, W * .8, W * .15, W * .08, num); count = counter(num, b, .8); }
  var holder = el("div", "", e); holder.style.position = "relative"; holder.style.width = r3(gw) + "px"; holder.style.height = r3(gh) + "px";
  var svg = crSvg(holder, gw, gh), figs = [], lit = 8, links = [];
  var at = function (i) { var c = i % cols, r = Math.floor(i / cols); return [cell * (c + .5) + (r % 2 ? cell * .18 : -cell * .18), cell * 1.1 * (r + .5)]; };
  var lineG = svgEl("g", {}, svg);
  for (var i = 0; i < cols * rows; i++) {
    var c = at(i), s = cell * .34, g = svgEl("g", {}, svg);
    svgEl("circle", { cx: r3(c[0]), cy: r3(c[1] - s * .62), r: r3(s * .36) }, g);
    svgEl("path", { d: "M" + r3(c[0] - s * .72) + " " + r3(c[1] + s * .95) + "C" + r3(c[0] - s * .72) + " " + r3(c[1] + s * .02) + " " + r3(c[0] - s * .4) + " " + r3(c[1] - s * .12) + " " + r3(c[0]) + " " + r3(c[1] - s * .12) + "C" + r3(c[0] + s * .4) + " " + r3(c[1] - s * .12) + " " + r3(c[0] + s * .72) + " " + r3(c[1] + s * .02) + " " + r3(c[0] + s * .72) + " " + r3(c[1] + s * .95) + "Z" }, g);
    g.setAttribute("fill", "rgba(222,228,236,.78)");
    figs.push({ g: g, c: c });
  }
  [2, 4, 11, 6].forEach(function (j) {
    var a = at(lit), z = at(j), mx = (a[0] + z[0]) / 2, my = Math.min(a[1], z[1]) - cell * .45;
    var p = svgEl("path", { d: "M" + r3(a[0]) + " " + r3(a[1] - cell * .1) + "Q" + r3(mx) + " " + r3(my) + " " + r3(z[0]) + " " + r3(z[1] - cell * .1), fill: "none", stroke: "rgba(140,195,255,.85)", "stroke-width": r3(1.8 * U), "stroke-linecap": "round" }, lineG);
    links.push({ e: p, len: p.getTotalLength() });
  });
  var ring = svgEl("circle", { cx: r3(at(lit)[0]), cy: r3(at(lit)[1]), r: r3(cell * .4), fill: "none", stroke: CR_BLUE, "stroke-width": r3(2.2 * U) }, svg);
  figs[lit].g.style.filter = "drop-shadow(0 0 " + r3(10 * U) + "px rgba(77,163,255,.95))";
  if (b.text) { var lb = el("div", "lab", e); lb.textContent = b.text; lb.style.fontSize = r3(W * .036) + "px"; fit(lb, W * .84, W * .036, W * .024, lb); }
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .4, .26); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .2) * l.q, key = r3(o) + ":" + r3(p);
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 36 * U - (1 - l.q) * 18 * U) + "px)";
    figs.forEach(function (f, i) {
      var a = E.backS(clamp((l.t - i * .03) / .3));
      f.g.style.opacity = r3(clamp(a * 1.5));
      f.g.setAttribute("transform", "translate(" + r3(f.c[0] * (1 - a)) + " " + r3(f.c[1] * (1 - a)) + ") scale(" + r3(a) + ")");
      key += ":" + r3(a);
    });
    var on = E.out(clamp((l.t - CROWD_LIGHT) / .25));
    figs[lit].g.setAttribute("fill", on > .5 ? CR_BLUE : "rgba(222,228,236,.78)");
    figs[lit].g.style.filter = on > .5 ? "drop-shadow(0 0 " + r3(10 * U) + "px rgba(77,163,255,.95))" : "none";
    var pulse = clamp((l.t - CROWD_LIGHT) / .8);
    ring.style.opacity = r3(on * (1 - pulse)); ring.setAttribute("r", r3(cell * (.36 + .5 * E.out(pulse))));
    links.forEach(function (k, i) { crDraw(k.e, k.len, E.inOut(clamp((l.t - CROWD_LIGHT - .1 - i * .06) / .4))); });
    key += ":" + r3(on) + ":" + r3(pulse);
    if (count) key += ":" + count(l.t - .2);
    return key;
  };
}
`;

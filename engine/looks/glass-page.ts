/**
 * Glass's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use its
 * helpers: el, life, fit, place, zone, counter...). Pure: no Node imports.
 *
 *  ribbon  (the section's loop, over a still of its glow) a neon mint ribbon flowing behind the person, twisting as it
 *          goes, its twist travelling along it
 *  big     a big italic serif word behind the head, white into mint, coming into focus as it rises; the words said
 *          before it small over it, after a short neon line
 *  say     small captions: the words in a frosted pill, the strong word big in italic serif under it as it's said
 *  card    a frosted card: an icon in a mint circle, the words with the key word in italic serif, a sheen across
 *  chip    a small frosted pill with an icon
 *  search  a frosted search bar typing the words as they're said, sent with a mint glow
 *  number  a frosted card counting up, thin figures, the label in italic serif
 *  chart   a frosted card, a soft line drawing itself up to the value as it counts
 *  stack   numbered frosted cards stacking up as the items are said, the earlier ones stepping back
 *  steps   a frosted checklist ticking as the items are said
 *  crowd   frosted avatars, one lighting mint, rings rippling out of it
 *  toggle  a frosted row with a switch flipping on (a check in its knob) as its word is said
 *  click   a frosted button, a cursor gliding in and clicking it, a ripple
 *  scene   a full-screen scene of dark glass coming into focus: a small line, a big italic headline (or a thin number
 *          counting up), a line under it, or the call to action's button, clicked
 *
 * Every frame is computed from t (no clocks); what holds still returns the same key, so the capture reuses the frame.
 */

import { CHART_DRAW, CROWD_LIGHT } from "../design";

export const GLASS_CSS = String.raw`
/* Glass */
.gl-frost{background:linear-gradient(180deg,rgba(242,255,252,.9) 0%,rgba(212,238,232,.82) 100%);border:1px solid rgba(255,255,255,.8);box-shadow:0 .5em 1.4em rgba(0,12,10,.36),0 .08em .25em rgba(0,12,10,.22),inset 0 1px 0 #fff;color:#0A1C18}
.gl-ser{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;letter-spacing:0}
.gl-word{left:0;width:100%;text-align:center;white-space:nowrap}
.gl-kick{position:absolute;display:flex;align-items:center;gap:.55em;font-family:'Inter','Noto Sans Devanagari';font-weight:500;letter-spacing:.01em;color:rgba(236,255,250,.92);white-space:nowrap;line-height:1.2;text-shadow:0 1px 2px rgba(0,0,0,.55),0 2px 14px rgba(0,0,0,.45)}
.gl-kick i{display:block;flex:none;width:1.4em;height:.12em;border-radius:.1em;background:#7CFFE4;box-shadow:0 0 .5em rgba(64,255,208,.95)}
.gl-big{position:absolute;left:0;width:100%;text-align:center;line-height:1;white-space:nowrap;filter:drop-shadow(0 0 .05em rgba(64,255,208,.5)) drop-shadow(0 .03em .08em rgba(0,0,0,.4))}
.gl-big span{display:inline-block;padding:0 .14em;background:linear-gradient(100deg,#FFFFFF 0%,#F4FFFC 34%,#A8FFEC 50%,#FFFFFF 62%,#8BF7DF 100%);background-size:280% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}
.gl-say{text-align:center;white-space:nowrap}
.gl-pill{display:inline-block;padding:.36em .95em .4em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:-.005em;line-height:1.2}
.gl-sbig{color:#fff;line-height:1.08;white-space:nowrap;text-shadow:0 0 .14em rgba(64,255,208,.6),0 .03em .1em rgba(0,0,0,.55)}
.gl-card{display:flex;flex-direction:column;gap:.55em;padding:.75em .85em .85em;border-radius:.75em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;line-height:1.15;overflow:hidden}
.gl-card .top{display:flex;align-items:center;justify-content:space-between}
.gl-ic{flex:none;display:flex;align-items:center;justify-content:center;width:1.7em;height:1.7em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#C9FFF2 0%,#5FF2D0 55%,#1DBF9C 100%);box-shadow:0 0 .6em rgba(64,255,208,.55),inset 0 1px 0 rgba(255,255,255,.7);color:#05322A}
.gl-ic svg{width:56%;height:56%;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.gl-dots{display:flex;gap:.18em}.gl-dots i{display:block;width:.22em;height:.22em;border-radius:50%;background:rgba(10,28,24,.35)}
.gl-acc{color:#0B7A64}
.gl-sheen{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;background:linear-gradient(105deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.75) 46%,rgba(255,255,255,0) 62%);background-size:300% 100%}
.gl-chip{display:flex;align-items:center;gap:.5em;padding:.32em .95em .32em .34em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.15}
.gl-val{font-weight:800;color:#0B7A64}
.gl-search{display:flex;align-items:center;gap:.5em;padding:.42em .45em .42em .8em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:500;white-space:nowrap;line-height:1.2}
.gl-mag{flex:none;width:1.05em;height:1.05em;color:#0A1C18}
.gl-mag svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.gl-sf{flex:1;overflow:hidden;white-space:nowrap}
.gl-caret{display:inline-block;width:.07em;height:1.05em;margin-left:.05em;vertical-align:-.16em;background:#0FA585;border-radius:.04em}
.gl-num{display:flex;flex-direction:column;align-items:center;padding:.5em 1.1em .7em;border-radius:.6em;text-align:center}
.gl-fig{font-family:'Inter','Noto Sans Devanagari';font-weight:250;letter-spacing:-.04em;line-height:1;white-space:nowrap;color:#07241E}
.gl-lab{font-size:.27em;line-height:1.1;white-space:nowrap;color:#0B6E5A;margin-top:.15em}
.gl-chart{padding:.7em .85em .55em;border-radius:.75em;font-family:'Inter','Noto Sans Devanagari'}
.gl-chart .row{display:flex;align-items:flex-end;justify-content:space-between;gap:.6em;margin-bottom:.3em}
.gl-chart .lab{font-size:1.05em;line-height:1.15;padding-bottom:.25em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#0B6E5A}
.gl-chart .val{font-weight:300;font-size:2.3em;letter-spacing:-.03em;line-height:1;white-space:nowrap;color:#07241E}
.gl-deck{position:relative}
.gl-dk{position:absolute;left:0;top:0;width:100%;display:flex;align-items:center;gap:.7em;padding:.62em .8em;border-radius:.7em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;line-height:1.15;white-space:nowrap;transform-origin:50% 0}
.gl-dk .n{flex:none;font-weight:700;font-size:.78em;letter-spacing:.04em;color:#0B7A64;padding:.28em .5em;border-radius:.5em;background:rgba(64,255,208,.22);border:1px solid rgba(11,122,100,.25)}
.gl-dk .tx{flex:1;overflow:hidden;text-overflow:ellipsis}
.gl-tab{position:absolute;left:0;padding:.36em .8em .34em .95em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:700;font-size:.6em;letter-spacing:.16em;text-transform:uppercase;white-space:nowrap}
.gl-list{display:flex;flex-direction:column;gap:.45em;padding:.75em .9em .85em;border-radius:.75em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;line-height:1.2}
.gl-list .t{font-size:1.25em;margin-bottom:.1em;white-space:nowrap}
.gl-li{display:flex;align-items:center;gap:.6em;padding:.38em .55em;border-radius:.55em;background:rgba(255,255,255,.55);white-space:nowrap}
.gl-ck{position:relative;flex:none;width:1.15em;height:1.15em;border-radius:50%;border:2px solid rgba(10,28,24,.28)}
.gl-ck b{position:absolute;left:-2px;top:-2px;width:1.15em;height:1.15em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#B8FFEE,#2FD9B2 60%,#14A887);box-shadow:0 0 .5em rgba(64,255,208,.7);display:flex;align-items:center;justify-content:center;color:#043127}
.gl-ck svg{width:62%;height:62%;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.gl-crowd{display:flex;flex-direction:column;align-items:center;padding:.6em .8em .7em;border-radius:.75em;font-family:'Inter','Noto Sans Devanagari'}
.gl-crowd .v{font-weight:300;font-size:2.4em;letter-spacing:-.03em;line-height:1;color:#07241E;white-space:nowrap}
.gl-crowd .l{font-size:1.4em;color:#0B6E5A;white-space:nowrap;margin-top:.3em}
.gl-tog{display:flex;align-items:center;gap:.8em;padding:.45em .5em .45em 1.05em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.15}
.gl-sw{position:relative;flex:none;width:2.6em;height:1.45em;border-radius:1em;background:rgba(10,28,24,.16);box-shadow:inset 0 1px 3px rgba(0,0,0,.25)}
.gl-fill{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:1em;background:linear-gradient(180deg,#7CFFE4,#22CFA8);box-shadow:0 0 .7em rgba(64,255,208,.75)}
.gl-knob{position:absolute;top:.15em;left:.15em;width:1.15em;height:1.15em;border-radius:50%;background:radial-gradient(circle at 38% 32%,#FFFFFF,#EEF6F4 70%,#C9D8D4);box-shadow:0 .08em .22em rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#0B7A64}
.gl-knob svg{width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.gl-btn{display:flex;align-items:center;gap:.6em;padding:.5em .5em .5em 1.15em;border-radius:2em;font-family:'Inter','Noto Sans Devanagari';font-weight:700;white-space:nowrap;line-height:1.1}
.gl-btn .go{flex:none;display:flex;align-items:center;justify-content:center;width:1.55em;height:1.55em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#C9FFF2 0%,#5FF2D0 55%,#1DBF9C 100%);box-shadow:0 0 .6em rgba(64,255,208,.6);color:#05322A}
.gl-btn.gl-round{padding:.42em}
.gl-btn .go svg{width:55%;height:55%;fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}
.gl-ripple{position:absolute;border-radius:2em;border:2px solid #7CFFE4;box-shadow:0 0 .8em rgba(64,255,208,.6);pointer-events:none}
.gl-cur{position:absolute;left:0;top:0;pointer-events:none}
.gl-scene{left:0;top:0;overflow:hidden}
.gl-zm{position:absolute;left:0;top:0;width:100%;height:100%}
.gl-back{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}
.gl-back>div,.gl-back>svg{position:absolute;left:0;top:0;width:100%;height:100%}
.gl-back .bg{background:linear-gradient(180deg,#020807 0%,#04120F 40%,#062019 68%,#020907 100%)}
.gl-stk{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff}
.gl-skick{font-family:'Inter','Noto Sans Devanagari';font-weight:600;letter-spacing:.26em;text-transform:uppercase;white-space:nowrap;color:#8CFFE6;line-height:1.2}
.gl-skick>span{display:inline-block;padding-left:.26em}
.gl-shead{line-height:1.02;white-space:nowrap;filter:drop-shadow(0 0 .05em rgba(64,255,208,.55))}
.gl-shead>span{display:inline-block;padding:0 .14em .06em;background:linear-gradient(180deg,#FFFFFF 0%,#F0FFFB 45%,#9BFBE6 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.gl-snum{font-family:'Inter','Noto Sans Devanagari';font-weight:200;letter-spacing:-.05em;line-height:1;white-space:nowrap;color:#F2FFFC;text-shadow:0 0 .08em rgba(64,255,208,.6)}
.gl-stail{font-family:'Inter','Noto Sans Devanagari';font-weight:500;color:rgba(232,255,250,.88);white-space:nowrap;line-height:1.2}
`;

export const GLASS_JS = String.raw`
/* ---------- Glass ---------- */
var GL_RGB = "64,255,208", GL_MINT = "#7CFFE4", GL_CHART = ${CHART_DRAW}, GL_LIGHT_AT = ${CROWD_LIGHT};
var GL_CURSOR = "M0 0L0 23.5L6.2 17.8L10.4 27.4L14.6 25.6L10.5 16.2L18.8 16.2Z";
var GL_SERIF = "'Instrument Serif','Noto Serif',Georgia,serif";
function glBox(e, x, y, w, h) { e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px"; e.style.width = r3(w) + "px"; e.style.height = r3(h) + "px"; }
function glSvg(parent, w, h) { return svgEl("svg", { width: r3(w), height: r3(h), viewBox: "0 0 " + r3(w) + " " + r3(h) }, parent); }
/* Lower case for the italic words (a figure stays as said: "$2M"). */
function glLower(s) { return String(s).split(" ").map(function (w) { return /\d/.test(w) ? w : w.toLowerCase(); }).join(" "); }
/* The italic serif's measures (canvas resolves the same fallbacks as the page). */
var GL_SM = null;
function glSerifM() {
  if (GL_SM) return GL_SM;
  var c = document.createElement("canvas").getContext("2d"); c.font = "italic 400 100px " + GL_SERIF;
  var m = c.measureText("x"), a = c.measureText("H");
  return (GL_SM = { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, x: m.actualBoundingBoxAscent / 100, cap: a.actualBoundingBoxAscent / 100 });
}
/* Defocus: blur and a little scale, from k 0 (soft) to 1 (sharp). */
function glFocus(e, k, from, blur) {
  var b = (1 - k) * blur;
  e.style.filter = b > .35 ? "blur(" + r3(b) + "px)" : "";
  return r3(b);
}

function glass(b) {
  switch (b.kind) {
    case "big": return glWord(b);
    case "say": return glSay(b);
    case "card": return glCard(b);
    case "chip": return glChip(b);
    case "search": return glSearch(b);
    case "number": return glCount(b);
    case "chart": return glChart(b);
    case "stack": return glStack(b);
    case "steps": return glSteps(b);
    case "crowd": return glCrowd(b);
    case "toggle": return glToggle(b);
    case "click": return glClick(b);
    case "scene": return glScene(b);
  }
  return null;
}

/* ---------- the ribbon (the section's loop, over a still of its glow) ---------- */
/* The ribbon's line: in from low on one side, under the face, out high on the other (mirrored on odd sections). */
function glRibbonLine() {
  var W = D.W, H = D.H, g = G.head, v = (D.variant || 0) % 2, mid = g.top + (g.chin - g.top) * .55;
  var P = [[-.2 * W, g.chin + .2 * H], [.06 * W, g.chin + .07 * H], [.27 * W, g.y + .045 * H], [g.x, mid], [.73 * W, g.y - .025 * H], [.96 * W, g.top + .015 * H], [1.22 * W, g.top + .07 * H]];
  if (v) P = P.map(function (p) { return [W - p[0], p[1]]; });
  // Catmull-Rom through the points, then even steps along it.
  var raw = [];
  for (var i = 0; i < P.length - 1; i++) {
    var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (var s = 0; s < 24; s++) {
      var t = s / 24, t2 = t * t, t3 = t2 * t;
      raw.push([
        .5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      ]);
    }
  }
  raw.push(P[P.length - 1]);
  var acc = [0];
  for (var j = 1; j < raw.length; j++) acc.push(acc[j - 1] + Math.hypot(raw[j][0] - raw[j - 1][0], raw[j][1] - raw[j - 1][1]));
  var total = acc[acc.length - 1], N = 110, out = [], k = 0;
  for (var n = 0; n <= N; n++) {
    var d = total * n / N;
    while (k < acc.length - 2 && acc[k + 1] < d) k++;
    var f = (d - acc[k]) / Math.max(1e-6, acc[k + 1] - acc[k]), a = raw[k], c = raw[k + 1];
    out.push({ x: a[0] + (c[0] - a[0]) * f, y: a[1] + (c[1] - a[1]) * f, s: n / N });
  }
  out.forEach(function (p, i) {
    var q = out[Math.max(0, i - 1)], r = out[Math.min(N, i + 1)], dx = r.x - q.x, dy = r.y - q.y, l = Math.hypot(dx, dy) || 1;
    p.nx = -dy / l; p.ny = dx / l;
  });
  return out;
}
function glPath(pts) { var d = ""; pts.forEach(function (p, i) { d += (i ? "L" : "M") + r3(p.x) + " " + r3(p.y); }); return d; }

function glRibbon() {
  var W = D.W, H = D.H, L = D.loopSeconds || 4, pts = glRibbonLine(), HW = W * .03;
  var svg = glSvg(root, W, H); svg.style.position = "absolute"; svg.style.left = "0"; svg.style.top = "0";
  if (D.part === "glow") {
    // The glow along the whole ribbon: wide and soft, then close and brighter. Drawn once per section.
    var defs = svgEl("defs", {}, svg), f1 = svgEl("filter", { id: "glw1", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
    svgEl("feGaussianBlur", { stdDeviation: r3(34 * U) }, f1);
    var f2 = svgEl("filter", { id: "glw2", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
    svgEl("feGaussianBlur", { stdDeviation: r3(12 * U) }, f2);
    var d = glPath(pts);
    svgEl("path", { d: d, fill: "none", stroke: "rgba(" + GL_RGB + ",.34)", "stroke-width": r3(HW * 5), "stroke-linecap": "round", filter: "url(#glw1)" }, svg);
    svgEl("path", { d: d, fill: "none", stroke: "rgba(" + GL_RGB + ",.5)", "stroke-width": r3(HW * 1.8), "stroke-linecap": "round", filter: "url(#glw2)" }, svg);
    return;
  }
  // The band: two edges either side of the line, as wide as the twist faces us; the face towards us is bright mint, the
  // back deep teal; a sheen runs along the bright face. The twist travels along it once a loop.
  var grp = svgEl("g", {}, svg);
  grp.style.filter = "drop-shadow(0 0 " + r3(7 * U) + "px rgba(" + GL_RGB + ",.85))";
  var quads = [];
  for (var i = 0; i < pts.length - 1; i++) quads.push(svgEl("path", {}, grp));
  var edge = svgEl("path", { fill: "none", stroke: "rgba(255,255,255,.85)", "stroke-width": r3(2.2 * U), "stroke-linecap": "round" }, grp);
  var TW = Math.PI * 2.6;
  items.push(function (t) {
    var ph = (t / L) * Math.PI * 2, A = [], B = [], C = [];
    pts.forEach(function (p) {
      var c = Math.cos(p.s * TW - ph), h = HW * (.16 + .84 * Math.abs(c)) * (c < 0 ? -1 : 1);
      A.push([p.x + p.nx * h, p.y + p.ny * h]); B.push([p.x - p.nx * h, p.y - p.ny * h]); C.push(c);
    });
    var ed = "";
    quads.forEach(function (q, i) {
      var c = (C[i] + C[i + 1]) / 2, a = Math.abs(c), front = c >= 0;
      var light = front ? 58 + 26 * a : 26 + 14 * a, sat = front ? 92 : 70;
      q.setAttribute("d", "M" + r3(A[i][0]) + " " + r3(A[i][1]) + "L" + r3(A[i + 1][0]) + " " + r3(A[i + 1][1]) + "L" + r3(B[i + 1][0]) + " " + r3(B[i + 1][1]) + "L" + r3(B[i][0]) + " " + r3(B[i][1]) + "Z");
      q.setAttribute("fill", "hsl(" + (front ? 166 : 172) + "," + sat + "%," + r3(light) + "%)");
      q.setAttribute("stroke", q.getAttribute("fill")); q.setAttribute("stroke-width", "1");
      if (front && a > .55) ed += (ed && C[i - 1] >= 0 && Math.abs(C[i - 1]) > .55 ? "L" : "M") + r3((A[i][0] * 2 + B[i][0]) / 3) + " " + r3((A[i][1] * 2 + B[i][1]) / 3);
    });
    edge.setAttribute("d", ed || "M0 0");
    return r3(t);
  });
}

/* ---------- the big italic word behind the head ---------- */
function glWord(b) {
  var W = D.W, H = D.H, g = G.head, M = glSerifM();
  var wrap = el("div", "gl-word"); wrap.style.top = "0"; wrap.style.height = H + "px";
  var big = el("div", "gl-big gl-ser", wrap), bs = el("span", "", big); bs.textContent = glLower(b.text);
  var px = fit(big, W * .92, W * .36, W * .15, bs);
  // A word the head would mostly hide in the middle tucks behind one side of it instead (the side with more room),
  // smaller if it must: more than 45% of it behind the head, or much of it on a close-up, where the word can't rise
  // past the top 5% and the head covers nearly the whole height of its letters (not just the lower third).
  var sw = bs.getBoundingClientRect().width, hl = g.x - g.w / 2, hr = g.x + g.w / 2;
  var hid = Math.max(0, Math.min(hr, W / 2 + sw / 2) - Math.max(hl, W / 2 - sw / 2)) / Math.max(1, sw);
  var cov = clamp((Math.max(g.top + M.x * px * .34, H * .05 + M.cap * px * 1.05) - g.top) / Math.max(1, M.cap * px));
  if (hid > .45 || hid * cov > .3) {
    var right = W - hr >= hl, room = right ? W * .97 - hr : hl - W * .03, k = Math.min(1, room / (sw * .85));
    if (k >= .34) {
      // Its edge still tucks behind the head, less where the head covers its letters' whole height.
      var ov = .04 + .11 * (1 - cov);
      px *= k; big.style.fontSize = r3(px) + "px"; sw = bs.getBoundingClientRect().width;
      big.style.textAlign = "left";
      bs.style.marginLeft = r3(right ? Math.min(W * .97 - sw, hr - sw * ov) : Math.max(W * .03, hl + sw * ov - sw)) + "px";
    }
  }
  // Its x-height just over the head (the head covers the lower third of it); never above the top 5%.
  var lh = 1, base = Math.max(g.top + M.x * px * .34, H * .05 + M.cap * px * 1.05);
  var lineTop = base - ((lh - M.asc - M.desc) / 2 + M.asc) * px;
  big.style.top = r3(lineTop) + "px";
  var kick = null, kx = 0;
  if (b.kicker) {
    kick = el("div", "gl-kick", wrap); el("i", "", kick); var ks = el("span", "", kick); ks.textContent = b.kicker;
    kick.style.fontSize = r3(W * .036) + "px";
    var br = bs.getBoundingClientRect(), kr = kick.getBoundingClientRect();
    kx = clamp(br.left + px * .12, W * .05, W * .95 - kr.width);
    kick.style.left = r3(kx) + "px";
    kick.style.top = r3(base - M.x * px - kr.height - px * .06 - (M.cap - M.x) * px * .6) + "px";
  }
  return function (t) {
    var l = life(t, b.start, b.end, .55, .32); if (!l) { hide(wrap); return ""; }
    var k = E.out(clamp(l.t / .55)), x = 1 - l.q, o = clamp(l.t / .2) * l.q;
    show(wrap, 1);
    big.style.opacity = r3(o);
    big.style.transform = "translateY(" + r3((1 - k) * 46 * U - x * 30 * U) + "px)";
    var blur = Math.max((1 - k) * 16 * U, x * 12 * U);
    bs.style.filter = blur > .35 ? "blur(" + r3(blur) + "px)" : "";
    bs.style.letterSpacing = r3(.05 * (1 - k) - .01) + "em";
    // One sheen across it as it settles.
    var sw = E.inOut(clamp((l.t - .3) / .9));
    bs.style.backgroundPosition = r3(100 - sw * 100) + "% 0";
    var key = r3(o) + ":" + r3(k) + ":" + r3(x) + ":" + r3(sw);
    if (kick) {
      var ka = E.out(clamp((l.t - .12) / .4)) * l.q;
      kick.style.opacity = r3(ka); kick.style.transform = "translateX(" + r3((1 - ka) * -20 * U) + "px)";
      key += ":" + r3(ka);
    }
    return key;
  };
}

/* ---------- captions ---------- */
/* Small captions: the words in a frosted pill as the line starts; the strong word (the item marked key) big in italic
   serif under it, rising into focus as it's said. */
function glSay(b) {
  var items = b.items || [], c = D.captions || { top: .645, bottom: .765 }, W = D.W, H = D.H, ki = -1;
  items.forEach(function (it, i) { if (it.key) ki = i; });
  var box = el("div", "gl-say"); box.style.left = r3(W * .05) + "px"; box.style.width = r3(W * .9) + "px";
  var pw = ki >= 0 ? items.slice(0, ki) : items, pill = null, big = null, bw = null;
  if (pw.length) {
    var pr = el("div", "", box); pill = el("span", "gl-pill gl-frost", pr);
    pill.textContent = pw.map(function (it) { return it.text; }).join(" ");
    fit(pill, W * .8, W * .04, W * .028, pill);
  }
  if (ki >= 0) {
    big = el("div", "gl-sbig gl-ser", box); bw = el("span", "", big); bw.style.display = "inline-block"; bw.textContent = items[ki].text;
    fit(big, W * .88, W * .115, W * .06, bw);
    big.style.marginTop = pill ? r3(-W * .004) + "px" : "0";
  }
  var h = box.getBoundingClientRect().height, top = c.top * H, room = (c.bottom - c.top) * H;
  box.style.top = r3(top + Math.max(0, (room - h) / 2)) + "px";
  // The big word comes into focus as it's said, or sooner when the caption would go before it had been up 0.45 s.
  var at = ki >= 0 ? Math.max(b.start + .1, Math.min(items[ki].at, b.end - .45)) : b.start;
  return function (t) {
    var l = life(t, b.start, b.end, .18, .06); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var key = r3(l.q);
    if (pill) {
      var p = E.backS(clamp(l.t / .24));
      pill.style.opacity = r3(clamp(l.t / .12));
      pill.style.transform = "translateY(" + r3((1 - p) * 10 * U) + "px) scale(" + r3(.92 + .08 * p) + ")";
      key += ":" + r3(p);
    }
    if (big) {
      var a = E.out(clamp((t - at + .06) / .3));
      bw.style.opacity = r3(a);
      bw.style.transform = "translateY(" + r3((1 - a) * 20 * U) + "px)";
      var bl = (1 - a) * 9 * U; bw.style.filter = bl > .35 ? "blur(" + r3(bl) + "px)" : "";
      key += ":" + r3(a);
    }
    return key;
  };
}

/* ---------- frosted graphics in front ---------- */
/* The words with the key word (the longest) in italic serif. */
function glWords(c, text) {
  var parts = String(text).split(/\s+/).filter(Boolean), best = -1, bl = 0;
  parts.forEach(function (w, i) { var n = w.replace(/[^\p{L}\p{N}]/gu, "").length; if (n >= 4 && n >= bl) { bl = n; best = i; } });
  parts.forEach(function (w, i) {
    if (i) c.appendChild(document.createTextNode(" "));
    var s = el("span", i === best && parts.length > 1 ? "gl-ser gl-acc" : "", c); s.textContent = w;
    if (i === best && parts.length > 1) s.style.fontSize = "1.12em";
  });
}
/* Coming in: up, out of focus and a little small; going: down and soft. */
function glIn(e, l, dy) {
  var p = E.out(l.p), o = clamp(l.t / .16) * l.q, x = 1 - l.q;
  e.style.opacity = r3(o);
  e.style.transform = "translateY(" + r3((1 - p) * dy * U + x * 16 * U) + "px) scale(" + r3(.94 + .06 * p) + ")";
  var bl = Math.max((1 - p) * 10 * U, x * 8 * U); e.style.filter = bl > .35 ? "blur(" + r3(bl) + "px)" : "";
  return r3(o) + ":" + r3(p);
}
function glSheen(parent) { var s = el("div", "gl-sheen", parent); return function (lt, from) { var k = E.inOut(clamp((lt - from) / .8)); s.style.backgroundPosition = r3(100 - k * 100) + "% 0"; s.style.opacity = k > 0 && k < 1 ? "1" : "0"; return r3(k); }; }

function glCard(b) {
  var W = D.W, e = el("div", "gl-card gl-frost");
  e.style.fontSize = r3(W * .05) + "px"; e.style.maxWidth = r3(W * .62) + "px";
  var top = el("div", "top", e), ic = el("span", "gl-ic", top); ic.innerHTML = icon(b.icon || "sparkles") || icon("check");
  var dots = el("span", "gl-dots", top); el("i", "", dots); el("i", "", dots); el("i", "", dots);
  var tx = el("div", "", e); glWords(tx, b.text);
  tx.style.whiteSpace = "normal"; tx.style.setProperty("text-wrap", "balance");
  var sheen = glSheen(e);
  fitHeight(e, W * .03);
  place(e, b.slot === "left" || b.slot === "right" ? b.slot : "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .42, .26); if (!l) { hide(e); return ""; }
    show(e, 1);
    return glIn(e, l, 40) + ":" + sheen(l.t, .35);
  };
}

function glChip(b) {
  var W = D.W, e = el("div", "gl-chip gl-frost"), ic = el("span", "gl-ic", e); ic.innerHTML = icon(b.icon || "sparkles") || icon("check");
  if (b.value) { var v = el("span", "gl-val", e); v.textContent = b.value; }
  var tx = el("span", "", e); tx.textContent = b.text;
  fit(e, W * .84, W * .046, W * .03, e);
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .34, .22); if (!l) { hide(e); return ""; }
    show(e, 1);
    return glIn(e, l, 26);
  };
}

/* A search bar: the words typed as they're said, a caret after them, sent with a mint glow. */
function glSearch(b) {
  var W = D.W, items = b.items || [], e = el("div", "gl-search gl-frost");
  var mag = el("span", "gl-mag", e); mag.innerHTML = icon("search");
  var field = el("span", "gl-sf", e), typed = el("span", "", field), caret = el("i", "gl-caret", field);
  var go = el("span", "gl-ic", e); go.innerHTML = icon("arrow");
  e.style.width = r3(W * .84) + "px";
  typed.textContent = b.text;
  var px = W * .046; e.style.fontSize = r3(px) + "px";
  for (var k = 0; k < 12 && field.scrollWidth > field.clientWidth + 1; k++) { px *= .93; e.style.fontSize = r3(px) + "px"; }
  typed.textContent = "";
  place(e, "chest");
  var marks = [], text = "";
  items.forEach(function (it, i) {
    var wt = (i ? " " : "") + it.text, span = Math.min(.3, Math.max(.12, ((items[i + 1] ? items[i + 1].at : it.at + .4) - it.at) * .8));
    for (var c = 0; c < wt.length; c++) marks.push(it.at + span * c / wt.length);
    text += wt;
  });
  var sent = (items.length ? items[items.length - 1].at : b.start) + .45;
  return function (t) {
    var l = life(t, b.start, b.end, .36, .24); if (!l) { hide(e); return ""; }
    show(e, 1);
    var key = glIn(e, l, 30);
    var n = 0; marks.forEach(function (m) { if (t >= m) n++; });
    typed.textContent = text.slice(0, n);
    var typing = n > 0 && n < text.length && t - marks[Math.max(0, n - 1)] < .4;
    var blink = typing || Math.floor(l.t / .5) % 2 === 0 ? 1 : 0;
    caret.style.opacity = blink;
    var lit = clamp((t - sent) / .12) * (1 - clamp((t - sent - .3) / .6));
    e.style.boxShadow = "0 .5em 1.4em rgba(0,12,10,.36),inset 0 1px 0 #fff,0 0 " + r3(1.3 * lit) + "em rgba(" + GL_RGB + "," + r3(.85 * lit) + ")";
    go.style.transform = "scale(" + r3(1 + .12 * lit) + ")";
    return key + ":" + n + ":" + blink + ":" + r3(lit);
  };
}

/* A frosted card counting up: thin figures, the label in italic serif, a ripple as it lands. */
function glCount(b) {
  var W = D.W, e = el("div", "gl-num gl-frost"), fg = el("div", "gl-fig", e), fs = el("span", "", fg);
  fs.textContent = b.value || "";
  e.style.fontSize = r3(W * .2) + "px";
  if (b.text) { var lb = el("div", "gl-lab gl-ser", e); lb.textContent = b.text; }
  fit(e, W * .8, W * .2, W * .09, e);
  e.style.width = r3(e.getBoundingClientRect().width - parseFloat(getComputedStyle(e).paddingLeft) * 2 - 2) + "px";
  var pos = place(e, "chest");
  var rip = el("div", "gl-ripple"); glBox(rip, pos.x - 6 * U, pos.y - 6 * U, pos.w + 12 * U, pos.h + 12 * U); rip.style.borderRadius = r3(W * .2 * .6) + "px";
  var count = counter(fs, b, .85);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .24); if (!l) { hide(e); hide(rip); return ""; }
    show(e, 1);
    var key = glIn(e, l, 36), c = count(l.t - .08), land = clamp((l.t - .9) / .55);
    if (land > 0 && land < 1) { show(rip, r3((1 - land) * .9 * l.q)); rip.style.transform = "scale(" + r3(1 + .12 * E.out(land)) + ")"; } else hide(rip);
    return key + ":" + c + ":" + r3(land);
  };
}

/* A frosted card: a soft line drawing itself up to the value (down for a fall) as the value counts. */
function glChart(b) {
  var W = D.W, neg = /^\s*[-−]/.test(b.value || ""), card = el("div", "gl-chart gl-frost");
  // Sized in em (the plot too), so place() can shrink it to the room in front of the person.
  card.style.fontSize = r3(W * .034) + "px"; card.style.width = r3(.78 / .034) + "em";
  var row = el("div", "row", card), lab = el("div", "lab gl-ser", row), val = el("div", "val", row);
  lab.textContent = b.text || ""; val.textContent = b.value || "";
  var pad = W * .034 * .85 * 2, cw = W * .78 - pad - 2, ch = W * .25;
  var plot = el("div", "", card); plot.style.position = "relative"; plot.style.height = r3(ch / (W * .034)) + "em";
  var svg = glSvg(plot, cw, ch), id = "glc" + b.id, defs = svgEl("defs", {}, svg); svg.style.width = "100%"; svg.style.height = "100%";
  var gr = svgEl("linearGradient", { id: id + "a", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
  svgEl("stop", { offset: "0", "stop-color": "rgba(" + GL_RGB + ",.45)" }, gr); svgEl("stop", { offset: "1", "stop-color": "rgba(" + GL_RGB + ",0)" }, gr);
  var cp = svgEl("clipPath", { id: id + "c" }, defs), cr = svgEl("rect", { x: 0, y: -10, width: 0, height: ch + 20 }, cp);
  for (var gy = 1; gy < 4; gy++) svgEl("path", { d: "M0 " + r3(ch * gy / 4) + "H" + r3(cw), stroke: "rgba(10,28,24,.1)", "stroke-width": "1" }, svg);
  var n = 7, pts = [];
  for (var i = 0; i <= n; i++) {
    var u = i / n, wob = Math.sin(i * 2.1 + (b.id || 0)) * .06, y = neg ? .2 + .62 * u + wob * (1 - u) : .82 - .64 * Math.pow(u, 1.35) + wob * (1 - u);
    pts.push([cw * u, ch * clamp(y, .08, .92)]);
  }
  var d = "M" + r3(pts[0][0]) + " " + r3(pts[0][1]);
  for (var j = 1; j < pts.length; j++) { var p0 = pts[j - 1], p1 = pts[j], mx = (p0[0] + p1[0]) / 2; d += "C" + r3(mx) + " " + r3(p0[1]) + " " + r3(mx) + " " + r3(p1[1]) + " " + r3(p1[0]) + " " + r3(p1[1]); }
  svgEl("path", { d: d + "L" + r3(cw) + " " + r3(ch) + "L0 " + r3(ch) + "Z", fill: "url(#" + id + "a)", "clip-path": "url(#" + id + "c)" }, svg);
  var line = svgEl("path", { d: d, fill: "none", stroke: "#12B894", "stroke-width": r3(4.5 * U), "stroke-linecap": "round", "clip-path": "url(#" + id + "c)" }, svg);
  var last = pts[pts.length - 1], dot = svgEl("circle", { cx: r3(last[0] - 1), cy: r3(last[1]), r: r3(8 * U), fill: "#fff", stroke: "#12B894", "stroke-width": r3(3.5 * U) }, svg);
  place(card, "chest");
  var count = counter(val, b, GL_CHART - .25);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .24); if (!l) { hide(card); return ""; }
    show(card, 1);
    var key = glIn(card, l, 36), dr = E.inOut(clamp((l.t - .25) / (GL_CHART - .25)));
    cr.setAttribute("width", r3(cw * dr + 2));
    var land = clamp((l.t - GL_CHART) / .4);
    dot.style.opacity = r3(land > 0 ? 1 : 0); dot.setAttribute("r", r3((8 + 5 * Math.sin(Math.PI * land)) * U));
    return key + ":" + r3(dr) + ":" + r3(land) + ":" + count(l.t - .25);
  };
}

/* Numbered frosted cards stacking up: each comes in as it's said, a step down and to the right of the one before and
   over its lower edge; the ones before dim a little. */
function glStack(b) {
  var W = D.W, items = (b.items || []).slice(0, 5), e = el("div", "gl-deck"), n = items.length;
  var cw = W * .62, sx = n > 1 ? Math.min(W * .05, (W * .84 - cw) / (n - 1)) : 0;
  e.style.width = r3(cw + sx * Math.max(0, n - 1)) + "px"; e.style.fontSize = r3(W * .046) + "px";
  var tab = null; if (b.text) { tab = el("div", "gl-tab gl-frost", e); tab.textContent = b.text; }
  var cards = items.map(function (it, i) {
    var c = el("div", "gl-dk gl-frost", e), nn = el("span", "n", c), tx = el("span", "tx", c);
    c.style.width = r3(cw) + "px"; nn.textContent = (i < 9 ? "0" : "") + (i + 1); tx.textContent = it.text;
    return { e: c, at: it.at };
  });
  var ch = n ? cards[0].e.getBoundingClientRect().height : 60, step = ch * .8;
  var tabH = tab ? tab.getBoundingClientRect().height + 10 * U : 0;
  // Smaller when the cascade is taller than the room in front of the person.
  var total = tabH + step * Math.max(0, n - 1) + ch, Z = zone(), k = clamp((Z.bottom - Z.top) / total, .6, 1);
  if (k < 1) {
    e.style.fontSize = r3(W * .046 * k) + "px"; ch *= k; step *= k; tabH *= k; sx *= k; cw *= k;
    e.style.width = r3(cw + sx * Math.max(0, n - 1)) + "px";
    cards.forEach(function (c) { c.e.style.width = r3(cw) + "px"; });
  }
  e.style.height = r3(total * k) + "px";
  if (tab) tab.style.top = "0";
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .3, .26); if (!l) { hide(e); return ""; }
    show(e, 1);
    var o = clamp(l.t / .14) * l.q, x = 1 - l.q, key = r3(o);
    e.style.opacity = r3(o); e.style.transform = "translateY(" + r3(x * 16 * U) + "px)";
    if (tab) { var ta = E.out(clamp(l.t / .3)); tab.style.opacity = r3(ta); tab.style.transform = "translateY(" + r3((1 - ta) * 10 * U) + "px)"; key += ":" + r3(ta); }
    var ins = cards.map(function (c) { return E.out(clamp((t - c.at + .08) / .38)); });
    cards.forEach(function (c, i) {
      var later = 0; for (var j = i + 1; j < cards.length; j++) later += ins[j];
      var a = ins[i];
      c.e.style.zIndex = String(10 + i);
      c.e.style.opacity = r3(a);
      c.e.style.transform = "translate(" + r3(sx * i + (1 - a) * 60 * U) + "px," + r3(tabH + step * i + (1 - a) * 30 * U) + "px) rotate(" + r3((1 - a) * 4) + "deg) scale(" + r3(.94 + .06 * a) + ")";
      c.e.style.filter = later > .05 ? "brightness(" + r3(1 - .07 * Math.min(2, later)) + ")" : "";
      key += ":" + r3(a) + "," + r3(later);
    });
    return key;
  };
}

/* A frosted checklist: each row ticks (a mint check fills its circle) as it's said. */
function glSteps(b) {
  var W = D.W, items = b.items || [], e = el("div", "gl-list gl-frost");
  e.style.fontSize = r3(W * .042) + "px"; e.style.width = r3(W * .7) + "px";
  if (b.text) { var tt = el("div", "t gl-ser", e); tt.textContent = b.text; }
  var rows = items.map(function (it) {
    var r = el("div", "gl-li", e), ck = el("span", "gl-ck", r), fill = el("b", "", ck), tx = el("span", "", r);
    fill.innerHTML = icon("check"); tx.textContent = it.text;
    return { r: r, f: fill, at: it.at };
  });
  fitHeight(e, W * .026);
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .36, .24); if (!l) { hide(e); return ""; }
    show(e, 1);
    var key = glIn(e, l, 34);
    rows.forEach(function (r) {
      var a = E.backS(clamp((t - r.at + .04) / .28));
      r.f.style.transform = "scale(" + r3(a) + ")"; r.f.style.opacity = r3(clamp(a * 2));
      r.r.style.opacity = r3(.55 + .45 * clamp(a));
      key += ":" + r3(a);
    });
    return key;
  };
}

/* Frosted avatars: they come in row by row, one lights mint and rings ripple out of it. */
function glCrowd(b) {
  var W = D.W, e = el("div", "gl-crowd gl-frost"); e.style.fontSize = r3(W * .034) + "px";
  var vnum = null, count = null;
  if (b.value) { var vv = el("div", "v", e); vnum = el("span", "", vv); vnum.textContent = b.value; count = counter(vnum, b, .8); }
  // Two rows where the room in front of the person is short (a close-up), so the crowd and its words stay big.
  var Zr = zone(), cols = 6, rows = Zr.bottom - Zr.top < W * .5 ? 2 : 3, cell = W * .1, gw = cell * cols, gh = cell * rows;
  // Sized in em, so fit() and place() shrink the figures with the words.
  var em = W * .034, holder = el("div", "", e); holder.style.position = "relative"; holder.style.width = r3(gw / em) + "em"; holder.style.height = r3(gh / em) + "em"; holder.style.marginTop = r3(.015 / .034) + "em";
  var svg = glSvg(holder, gw, gh), figs = [], lit = 8; svg.style.width = "100%"; svg.style.height = "100%";
  var at = function (i) { return [cell * (i % cols + .5), cell * (Math.floor(i / cols) + .5)]; };
  var rings = [0, 1].map(function () { var c = at(lit); return svgEl("circle", { cx: r3(c[0]), cy: r3(c[1]), r: r3(cell * .42), fill: "none", stroke: "#12B894", "stroke-width": r3(2.4 * U) }, svg); });
  for (var i = 0; i < cols * rows; i++) {
    var c = at(i), r = cell * .4, g = svgEl("g", {}, svg);
    svgEl("circle", { cx: r3(c[0]), cy: r3(c[1]), r: r3(r), fill: "rgba(255,255,255,.7)", stroke: "rgba(10,28,24,.18)", "stroke-width": "1.5" }, g);
    var fig = svgEl("g", { fill: "rgba(10,28,24,.42)" }, g);
    svgEl("circle", { cx: r3(c[0]), cy: r3(c[1] - r * .22), r: r3(r * .26) }, fig);
    svgEl("path", { d: "M" + r3(c[0] - r * .5) + " " + r3(c[1] + r * .55) + "Q" + r3(c[0]) + " " + r3(c[1] - r * .12) + " " + r3(c[0] + r * .5) + " " + r3(c[1] + r * .55) + "Z" }, fig);
    figs.push({ g: g, disc: g.firstChild, fig: fig });
  }
  if (b.text) { var lb = el("div", "l gl-ser", e); lb.textContent = b.text; }
  fit(e, W * .86, W * .034, W * .024, e);
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .4, .24); if (!l) { hide(e); return ""; }
    show(e, 1);
    var key = glIn(e, l, 34);
    figs.forEach(function (f, i) {
      var a = E.out(clamp((l.t - .1 - (i % cols) * .02 - Math.floor(i / cols) * .06) / .3));
      f.g.style.opacity = r3(a); key += ":" + r3(a);
    });
    var on = clamp((l.t - GL_LIGHT_AT) / .15), L = figs[lit];
    L.disc.setAttribute("fill", on > .5 ? "#5FF2D0" : "rgba(255,255,255,.7)");
    L.fig.setAttribute("fill", on > .5 ? "#05322A" : "rgba(10,28,24,.42)");
    L.g.style.filter = on > .5 ? "drop-shadow(0 0 " + r3(10 * U) + "px rgba(" + GL_RGB + ",.95))" : "";
    rings.forEach(function (rg, k) {
      var q = clamp((l.t - GL_LIGHT_AT - k * .32) / .9);
      rg.style.opacity = r3(on > .5 && q > 0 && q < 1 ? 1 - q : 0); rg.setAttribute("r", r3(cell * (.42 + .8 * E.out(q))));
      key += ":" + r3(q);
    });
    if (count) key += ":" + count(l.t - .2);
    return key + ":" + r3(on);
  };
}

/* A frosted row with a switch: it flips on as its word is said, a check in its knob, the track filling mint. */
function glToggle(b) {
  var W = D.W, e = el("div", "gl-tog gl-frost"), tx = el("span", "", e); tx.textContent = b.text;
  var sw = el("span", "gl-sw", e), fl = el("span", "gl-fill", sw), kn = el("span", "gl-knob", sw); kn.innerHTML = icon("check");
  var ck = kn.firstChild;
  fit(e, W * .84, W * .052, W * .03, e);
  place(e, "chest");
  var flip = (b.items && b.items[0]) ? b.items[0].at : b.start + .6;
  var dist = sw.getBoundingClientRect().width - kn.getBoundingClientRect().width - parseFloat(getComputedStyle(kn).left) * 2;
  return function (t) {
    var l = life(t, b.start, b.end, .36, .24); if (!l) { hide(e); return ""; }
    show(e, 1);
    var key = glIn(e, l, 30), f = E.backS(clamp((t - flip) / .3)), lit = clamp((t - flip) / .2);
    kn.style.transform = "translateX(" + r3(dist * f) + "px)";
    fl.style.opacity = r3(lit);
    if (ck) ck.style.opacity = r3(clamp((t - flip - .12) / .15));
    var glow = clamp((t - flip) / .1) * (1 - clamp((t - flip - .2) / .6));
    e.style.boxShadow = "0 .5em 1.4em rgba(0,12,10,.36),inset 0 1px 0 #fff,0 0 " + r3(1.2 * glow) + "em rgba(" + GL_RGB + "," + r3(.8 * glow) + ")";
    return key + ":" + r3(f) + ":" + r3(lit) + ":" + r3(glow);
  };
}

/* Our cursor: an arrow with a soft shadow. */
function glCursorEl(parent) {
  var size = 60 * U, cur = svgEl("svg", { width: r3(size * .7), height: r3(size), viewBox: "-2 -2 23 32", "class": "gl-cur" }, parent);
  svgEl("path", { d: GL_CURSOR, fill: "#0A1C18", stroke: "#FFFFFF", "stroke-width": "1.8", "stroke-linejoin": "round" }, cur);
  cur.style.filter = "drop-shadow(0 " + r3(3 * U) + "px " + r3(5 * U) + "px rgba(0,0,0,.4))";
  return cur;
}
/* A cursor gliding in from below left to (x, y), pressing at the click and easing off; the ripple going out. */
function glClicker(parent, x, y, at, rip) {
  var cur = glCursorEl(parent);
  return function (t) {
    var g = E.inOut(clamp((t - (at - .6)) / .5)), press = clamp((t - at + .04) / .08) * (1 - clamp((t - at - .1) / .12));
    var away = E.out(clamp((t - at - .3) / .5));
    var cx = x - (1 - g) * 170 * U - away * 22 * U, cy = y + (1 - g) * 220 * U + away * 30 * U;
    cur.style.opacity = r3(clamp((t - (at - .6)) / .12));
    cur.style.transform = "translate(" + r3(cx) + "px," + r3(cy) + "px) scale(" + r3(1 - .12 * press) + ")";
    var q = clamp((t - at) / .6);
    if (rip) { rip.style.opacity = r3(q > 0 && q < 1 ? (1 - q) * .9 : 0); rip.style.transform = "scale(" + r3(1 + .25 * E.out(q)) + ")"; }
    return r3(g) + ":" + r3(press) + ":" + r3(away) + ":" + r3(q);
  };
}

/* A frosted button with its words and a mint arrow; a cursor glides in and clicks it, a ripple goes out. */
function glClick(b) {
  var W = D.W, e = el("div", ""), btn = el("div", "gl-btn gl-frost", e), tx = el("span", "", btn); tx.textContent = b.text;
  var go = el("span", "go", btn); go.innerHTML = icon("arrow");
  e.style.position = "absolute"; e.style.padding = r3(40 * U) + "px " + r3(60 * U) + "px " + r3(90 * U) + "px";
  fit(btn, W * .72, W * .052, W * .03, btn);
  var pos = place(e, "chest"), br = btn.getBoundingClientRect();
  var bx = br.left - pos.x, by = br.top - pos.y, bw = br.width, bh = br.height;
  var rip = el("div", "gl-ripple", e); glBox(rip, bx - 8 * U, by - 8 * U, bw + 16 * U, bh + 16 * U); rip.style.borderRadius = r3(bh) + "px";
  var at = (b.items && b.items[0]) ? b.items[0].at : b.start + .9;
  var click = glClicker(e, bx + bw - bh * .55, by + bh * .5, at, rip);
  return function (t) {
    var l = life(t, b.start, b.end, .36, .24); if (!l) { hide(e); return ""; }
    show(e, 1);
    var key = glIn(btn, l, 30), press = clamp((t - at + .02) / .08) * (1 - clamp((t - at - .08) / .16));
    var lit = clamp((t - at) / .08) * (1 - clamp((t - at - .2) / .6));
    btn.style.transform += " scale(" + r3(1 - .06 * press) + ")";
    go.style.boxShadow = "0 0 " + r3(.6 + 1 * lit) + "em rgba(" + GL_RGB + "," + r3(.6 + .4 * lit) + ")";
    return key + ":" + r3(press) + ":" + r3(lit) + ":" + click(t);
  };
}

/* ---------- full-screen scenes ---------- */
/* A scene of dark glass coming into focus: a small line, a big italic headline (or a thin number counting up), a line
   under it, or the call to action's button, clicked. The lit backdrop is a still under it (lookDrawings); the scene's own
   drawing has the backdrop unlit while it comes and goes, and fades that off once the still is in. */
function glScene(b) {
  var W = D.W, H = D.H, sc = el("div", "gl-scene"); glBox(sc, 0, 0, W, H);
  // A corner stays cut (2 px) on the frame, which doesn't move, so no frame is fully opaque (see crScene).
  sc.style.clipPath = "polygon(0 2px,2px 0,100% 0,100% 100%,0 100%)";
  var zm = el("div", "gl-zm", sc), flat = glBackdrop(zm, b.variant || 0, false);
  var stk = el("div", "gl-stk", zm); stk.style.left = r3(W * .06) + "px"; stk.style.width = r3(W * .88) + "px";
  var parts = [], count = null, click = null, btn = null;
  if (b.kicker) { var k = el("div", "gl-skick", stk), ks = el("span", "", k); ks.textContent = b.kicker; fit(k, W * .84, W * .034, W * .024, ks); parts.push({ e: k, at: .1 }); }
  if (b.value) {
    var nb = el("div", "gl-snum", stk), ns = el("span", "", nb); ns.textContent = b.value;
    fit(nb, W * .86, W * .42, W * .16, ns); nb.style.marginTop = r3(W * .015) + "px";
    parts.push({ e: nb, at: .14 }); count = counter(ns, b, .95);
  } else {
    var hd = el("div", "gl-shead gl-ser", stk), hs = el("span", "", hd); hs.textContent = b.text;
    fitHeading(hd, hs, W * .88, W * (b.icon ? .17 : .22), W * .09, H * (b.icon ? .26 : .3));
    // A word too long to wrap would spill past the width (the box measures no wider than its max): shrink it.
    for (var sk = 0; sk < 14 && hs.scrollWidth > W * .88; sk++) hd.style.fontSize = r3(parseFloat(hd.style.fontSize) * .94) + "px";
    hd.style.marginTop = r3(W * .01) + "px";
    parts.push({ e: hd, at: .14 });
    if (b.tail) {
      var tl = el("div", "gl-stail", stk), ts = el("span", "", tl); ts.textContent = b.tail;
      fit(tl, W * .84, W * .06, W * .036, ts); tl.style.marginTop = r3(W * .035) + "px";
      parts.push({ e: tl, at: .42 });
    }
    if (b.icon) {
      var bw = el("div", "", stk); bw.style.position = "relative"; bw.style.marginTop = r3(W * .07) + "px";
      btn = el("div", "gl-btn gl-frost", bw); btn.style.fontSize = r3(W * .056) + "px";
      // The button says the ask's verb ("Follow", "Save"); any other ask gets a round button with the arrow alone.
      var vb = /^(follow|save|comment|share|subscribe|join|try|get|grab|download|book|start|shop|watch|read|send)\b/i.exec(b.text || "");
      if (vb) { var bt = el("span", "", btn); bt.textContent = vb[1].charAt(0).toUpperCase() + vb[1].slice(1).toLowerCase(); } else btn.classList.add("gl-round");
      var bg = el("span", "go", btn); bg.innerHTML = icon(b.icon) || icon("arrow");
      parts.push({ e: bw, at: .42 });
      var rip = el("div", "gl-ripple", bw), br = btn.getBoundingClientRect(), wr = bw.getBoundingClientRect();
      glBox(rip, br.left - wr.left - 8 * U, br.top - wr.top - 8 * U, br.width + 16 * U, br.height + 16 * U); rip.style.borderRadius = r3(br.height) + "px";
      var at = (b.items && b.items[0]) ? b.items[0].at - b.start : 1.1;
      click = { f: glClicker(bw, br.left - wr.left + br.width - br.height * .55, br.top - wr.top + br.height * .5, at, rip), at: at };
    }
  }
  var hh = stk.getBoundingClientRect().height;
  stk.style.top = r3(H * .46 - hh / 2) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .4, .34); if (!l) { hide(sc); return ""; }
    show(sc, 1);
    var lt = l.t, te = (1 - l.q) * .34, k = E.out(clamp(lt / .4)), x = E.inOut(clamp((te - .04) / .3));
    // The dark room crossfades over the speaker as its words come into focus, never an empty dark frame between.
    sc.style.opacity = r3(clamp(lt / .22) * (1 - x));
    var s = (1.07 - .07 * k) * (1 + .05 * x), bl = Math.max((1 - k) * 26 * U, x * 18 * U);
    zm.style.transform = "scale(" + r3(s) + ")"; zm.style.filter = bl > .35 ? "blur(" + r3(bl) + "px)" : "";
    var fo = te > 0 ? clamp(te / .1) : 1 - clamp((lt - .5) / .12);
    if (fo > .002) { flat.style.visibility = "visible"; flat.style.opacity = r3(fo); } else flat.style.visibility = "hidden";
    var key = r3(s) + ":" + r3(bl) + ":" + r3(fo) + ":" + r3(x);
    parts.forEach(function (p) {
      var a = E.out(clamp((lt - p.at) / .4));
      p.e.style.opacity = r3(a);
      p.e.style.transform = "translateY(" + r3((1 - a) * 26 * U) + "px)";
      key += ":" + r3(a);
    });
    if (count) key += ":" + count(lt - .3);
    if (click) {
      key += ":" + click.f(lt);
      var press = clamp((lt - click.at + .02) / .08) * (1 - clamp((lt - click.at - .08) / .16));
      btn.style.transform = "scale(" + r3(1 - .06 * press) + ")";
      key += ":" + r3(press);
    }
    return key;
  };
}

/* The scene's backdrop: deep teal-black glass; lit (the still under a scene): a soft mint glow behind the words, the
   ribbon's trace sweeping across, softly blurred, frosted orbs drifting at the edges and a vignette. Odd sections
   sweep the other way. */
function glBackdrop(parent, variant, lit) {
  var bk = el("div", "gl-back", parent), W = D.W, H = D.H, v = (variant || 0) % 2;
  if (parent === root) glBox(bk, 0, 0, W, H);
  el("div", "bg", bk);
  if (!lit) return bk;
  el("div", "", bk).style.background = "radial-gradient(ellipse 75% 32% at 50% 46%,rgba(" + GL_RGB + ",.3),rgba(" + GL_RGB + ",.09) 52%,rgba(" + GL_RGB + ",0) 78%)";
  var svg = glSvg(bk, W, H), defs = svgEl("defs", {}, svg);
  var f = svgEl("filter", { id: "glbk", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs); svgEl("feGaussianBlur", { stdDeviation: r3(18 * U) }, f);
  var f2 = svgEl("filter", { id: "glbk2", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs); svgEl("feGaussianBlur", { stdDeviation: r3(5 * U) }, f2);
  var sx = function (x) { return v ? W - x : x; };
  var d = "M" + r3(sx(-.15 * W)) + " " + r3(H * .86) + "C" + r3(sx(.3 * W)) + " " + r3(H * .62) + " " + r3(sx(.1 * W)) + " " + r3(H * .2) + " " + r3(sx(.55 * W)) + " " + r3(H * .24) + "S" + r3(sx(1.05 * W)) + " " + r3(H * .5) + " " + r3(sx(1.18 * W)) + " " + r3(H * .3);
  svgEl("path", { d: d, fill: "none", stroke: "rgba(" + GL_RGB + ",.32)", "stroke-width": r3(W * .1), "stroke-linecap": "round", filter: "url(#glbk)" }, svg);
  svgEl("path", { d: d, fill: "none", stroke: "rgba(170,255,236,.5)", "stroke-width": r3(W * .012), "stroke-linecap": "round", filter: "url(#glbk2)" }, svg);
  [[.14, .13, .1], [.86, .76, .13], [.8, .16, .055], [.2, .82, .07]].forEach(function (o, i) {
    var cx = sx(o[0] * W), cy = o[1] * H, r = o[2] * W, id = "glo" + i, gr = svgEl("radialGradient", { id: id, cx: ".38", cy: ".32", r: ".75" }, defs);
    svgEl("stop", { offset: "0", "stop-color": "rgba(220,255,247,.2)" }, gr); svgEl("stop", { offset: "1", "stop-color": "rgba(" + GL_RGB + ",.03)" }, gr);
    svgEl("circle", { cx: r3(cx), cy: r3(cy), r: r3(r), fill: "url(#" + id + ")", stroke: "rgba(200,255,242,.22)", "stroke-width": r3(1.5 * U) }, svg);
  });
  el("div", "", bk).style.background = "radial-gradient(ellipse 90% 75% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.62) 100%)";
  return bk;
}
`;

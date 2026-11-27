import { fontUrl } from "./html-layer";

/**
 * The page every designed look is drawn on (engine/design.ts has the data). Data arrives through window.__init;
 * window.__frame(t) draws moment t and returns a short key of what it drew (same key = same picture, so the capture
 * reuses the last frame). No clocks or CSS transitions: every frame is computed from t, so renders are identical.
 *
 * Parts: "bg" = one section's set (a still), "loop" = one cycle of a section's loop (halo ring, ribbons),
 * "behind" / "front" = the beats on either side of the person.
 */

const CSS = String.raw`
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
#root{position:absolute;left:0;top:0;overflow:hidden}
#root>*{position:absolute;box-sizing:border-box}
#root *{box-sizing:border-box}
.w{display:inline-block}
svg{display:block;overflow:visible}
.ic svg,.ck svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.spark svg{width:100%;height:100%;fill:currentColor}
.badge{flex:none;min-width:1.55em;height:1.55em;padding:0 .28em;border-radius:.38em;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:1.15em;line-height:1}

/* halo */
.h-title{width:88%;text-align:center;color:#fff;font-family:'Poppins';font-weight:800;line-height:1.08;letter-spacing:-.01em}
.h-title .w{margin:0 .1em;text-shadow:0 0 .32em rgba(var(--g),.85),0 .1em .35em rgba(0,0,0,.55)}
.hl{color:var(--a)}
.glass{background:linear-gradient(135deg,rgba(26,42,96,.9),rgba(8,14,40,.82));border:.045em solid rgba(var(--g),.62);box-shadow:0 .32em .9em rgba(0,0,0,.45),0 0 .75em rgba(var(--g),.32),inset 0 .03em 0 rgba(255,255,255,.28)}
.h-chip{display:inline-flex;align-items:center;gap:.34em;padding:.28em .8em .28em .3em;border-radius:999px;color:#fff;font:700 54px 'Poppins';white-space:nowrap;line-height:1.1}
.h-chip .ic{width:1.45em;height:1.45em;border-radius:50%;padding:.3em;background:radial-gradient(circle at 32% 28%,#fff 0%,var(--a) 72%);color:#0A1636;flex:none;box-shadow:0 0 .45em rgba(var(--g),.75)}
.h-card{display:flex;align-items:center;gap:.5em;padding:.48em .8em .48em .48em;border-radius:.6em;color:#fff;font:700 50px 'Poppins';line-height:1.14}
.h-card .ic{width:1.9em;height:1.9em;border-radius:.45em;padding:.42em;background:linear-gradient(140deg,#fff,var(--a));color:#0A1636;flex:none}
.h-card .badge{background:linear-gradient(140deg,#fff,var(--a));color:#0A1636}
.h-num{display:flex;flex-direction:column;align-items:center;padding:.08em .42em .2em;border-radius:.26em;font:900 150px 'Poppins';line-height:1.08}
.h-num .v{white-space:nowrap;background:linear-gradient(180deg,#fff 25%,var(--a) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;text-align:center}
.h-num .l{font-size:.28em;font-weight:700;color:rgba(255,255,255,.94);white-space:nowrap;display:flex;align-items:center;gap:.3em}
.h-num .l .ic{width:1.1em;height:1.1em;color:var(--a)}
.h-list{padding:.6em .75em .45em;border-radius:.55em;color:#fff;font:700 44px 'Poppins';line-height:1.18}
.h-list .t{font-weight:800;color:var(--a);margin-bottom:.2em;white-space:nowrap}
.it{display:flex;align-items:center;gap:.42em;margin:.3em 0;white-space:nowrap}
.h-list .ck{width:1.15em;height:1.15em;border-radius:50%;padding:.22em;background:var(--a);color:#0A1636;flex:none}
.h-big{left:0;width:100%;text-align:center;font-family:'Anton';line-height:.92;white-space:nowrap}
.h-big span{display:inline-block;background:linear-gradient(180deg,#fff 0%,#fff 38%,var(--a) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 .08em rgba(var(--g),.6))}
.glow,.ring,.arc{border-radius:50%}
.arc{background:conic-gradient(from 0deg,rgba(255,255,255,0) 0deg,rgba(255,255,255,.98) 22deg,rgba(255,255,255,0) 78deg);-webkit-mask:radial-gradient(circle closest-side,transparent calc(100% - 20px),#000 calc(100% - 15px),#000 calc(100% - 3px),transparent 100%)}

/* studio */
.sbg,.vig{left:0;top:0;width:100%;height:100%}
.floor{left:-15%;width:130%;bottom:-8%;height:36%}
.beam{top:-12%;height:130%}
.orb{border-radius:50%;filter:blur(18px)}
.s-head,.s-big{left:6%;width:88%;text-align:center;font-family:'Anton';line-height:.98;white-space:nowrap}
.s-head span,.s-big span,.s-num .v{display:inline-block;background:linear-gradient(180deg,#FFF1C4 0%,#F6CF7A 45%,#D9982E 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.s-head span,.s-big span{filter:drop-shadow(0 10px 26px rgba(0,0,0,.45))}
.sglass{background:linear-gradient(135deg,rgba(var(--t),.9),rgba(14,4,8,.84));border:.035em solid rgba(246,207,122,.72);box-shadow:0 .4em 1.1em rgba(0,0,0,.45),inset 0 .025em 0 rgba(255,255,255,.35)}
.s-card{display:flex;align-items:center;gap:.45em;padding:.42em .75em .42em .42em;border-radius:.5em;color:#FFF4DC;font:800 54px 'Poppins';line-height:1.12}
.s-card .ic{width:1.75em;height:1.75em;border-radius:.42em;padding:.38em;background:linear-gradient(160deg,#FFF1C4,#E0A33E);color:#2A0A12;flex:none}
.s-card .badge{background:linear-gradient(160deg,#FFF1C4,#E0A33E);color:#2A0A12}
.s-card .hl{color:#F6CF7A}
.s-num{display:flex;flex-direction:column;align-items:center;padding:.04em .5em .18em;border-radius:.22em;font:400 180px 'Anton';line-height:1.05}
.s-num .v{white-space:nowrap}
.s-num .l{font:700 .25em 'Poppins';color:#FFF4DC;white-space:nowrap;display:flex;align-items:center;gap:.3em}
.s-num .l .ic{width:1.1em;height:1.1em;color:#F6CF7A}
.s-list{padding:.6em .8em .45em;border-radius:.5em;color:#FFF4DC;font:700 44px 'Poppins';line-height:1.18}
.s-list .t{font:400 1.25em 'Anton';color:#F6CF7A;margin-bottom:.12em;white-space:nowrap}
.s-list .ck{width:1.15em;height:1.15em;border-radius:.3em;padding:.2em;background:linear-gradient(160deg,#FFF1C4,#E0A33E);color:#2A0A12;flex:none}

/* depth */
.d-shade{left:0;top:0;width:100%;height:100%}
.d-big{left:0;width:100%;text-align:center;font-family:'Anton';line-height:.9;white-space:nowrap}
.d-big span{display:inline-block;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 16px 34px rgba(0,0,0,.38))}
.d-big.v0 span{background-image:linear-gradient(180deg,#FFFCD0 0%,#FFE95A 42%,#F7C600 100%)}
.d-big.v1 span{background-image:linear-gradient(180deg,#FFFFFF 0%,#EEF2FA 50%,#BFCBE0 100%)}
.d-big.v2 span{background-image:linear-gradient(180deg,#E9FDFF 0%,#86E9FF 45%,#2EA6FF 100%)}
.d-big.v3 span{background-image:linear-gradient(180deg,#FFE3EC 0%,#FF8FB3 45%,#FF3D7F 100%)}

/* explainer */
.x-paper,.x-grid,.x-vig{left:0;top:0;width:100%;height:100%}
.x-grid{background-image:linear-gradient(rgba(40,55,80,.08) 2px,transparent 2px),linear-gradient(90deg,rgba(40,55,80,.08) 2px,transparent 2px)}
.x-vig{background:radial-gradient(ellipse 90% 75% at 50% 45%,rgba(0,0,0,0) 62%,rgba(70,50,20,.16) 100%)}
.x-doodle path{fill:none;stroke:rgba(40,40,40,.17);stroke-width:5;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round}
.x-head,.x-big{left:4%;width:92%;text-align:center;font-family:'Permanent Marker';color:#151515;line-height:1.08;white-space:nowrap}
.in{position:relative;display:inline-block;z-index:0}
.in .tx{display:inline-block}
.mk{position:absolute;left:-.14em;right:-.14em;bottom:.08em;height:.42em;border-radius:.12em;transform-origin:0 50%;z-index:-1}
.x-note{display:flex;align-items:center;gap:.38em;padding:.62em .72em .64em;font:400 52px 'Permanent Marker';color:#151515;line-height:1.14;text-transform:uppercase;box-shadow:0 .35em .55em rgba(0,0,0,.17),0 .04em .08em rgba(0,0,0,.18)}
.x-note .ic{width:1.25em;height:1.25em;color:#151515;flex:none}
.x-note .ic svg{stroke-width:2.6}
.x-note .badge{border:.07em solid #151515;border-radius:50%;font-family:'Permanent Marker';font-weight:400}
.x-note .ul{background:linear-gradient(transparent 62%,rgba(229,72,59,.55) 62%,rgba(229,72,59,.55) 88%,transparent 88%)}
.tape{position:absolute;top:-.3em;left:50%;width:2.4em;height:.6em;margin-left:-1.2em;background:rgba(255,255,255,.62);box-shadow:0 .02em .05em rgba(0,0,0,.12)}
.x-ink path{fill:none;stroke:#151515;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}
.x-num{display:flex;flex-direction:column;align-items:center;font:400 170px 'Permanent Marker';color:#151515;line-height:1.02}
.x-num .v{white-space:nowrap;position:relative;display:inline-block;padding:0 .22em}
.x-num .v svg{position:absolute;left:-6%;top:-14%;width:112%;height:128%}
.x-num .v svg path{fill:none;stroke-width:7;stroke-linecap:round}
.x-num .l{font:700 .26em 'Poppins';color:#151515;white-space:nowrap;margin-top:.12em;padding:.1em .5em;background:rgba(255,255,255,.75);border-radius:.3em}
.x-list{padding:.7em .85em .6em;font:400 44px 'Permanent Marker';color:#151515;line-height:1.15;box-shadow:0 .35em .55em rgba(0,0,0,.16),0 .04em .08em rgba(0,0,0,.18)}
.x-list .t{font-size:1.12em;margin-bottom:.15em;white-space:nowrap}
.x-list .ck{width:1.05em;height:1.05em;border:.08em solid #151515;border-radius:.14em;padding:.04em;color:#E5483B;flex:none}
.x-list .ck svg{stroke-width:3.4}

/* ribbon */
.r-band{left:-30%;width:160%;display:flex;align-items:center;overflow:hidden;white-space:nowrap;box-shadow:0 .2em .6em rgba(0,0,0,.35)}
.r-track{display:flex;white-space:nowrap}
.r-unit{flex:none;font-family:'Archivo Black';text-transform:uppercase;padding:0 .3em;line-height:1}
.r-unit i{font-style:normal;padding-left:.6em}
.r-slab{display:inline-flex;align-items:center;gap:.28em;padding:.1em .38em .12em;color:#0B0B0B;font:400 64px 'Archivo Black';text-transform:uppercase;white-space:nowrap;line-height:1.12;box-shadow:.11em .11em 0 #0B0B0B}
.r-slab .ic{width:.95em;height:.95em;color:#0B0B0B;flex:none}
.r-slab .ic svg{stroke-width:2.8}
.r-slab .badge{background:#0B0B0B;color:var(--c);border-radius:.12em}
.r-stack{display:flex;flex-direction:column;align-items:center;gap:.14em}
.r-stack.l{align-items:flex-start}

/* collage */
.c-paper,.c-dots,.c-rays{left:0;top:0;width:100%;height:100%}
.c-head,.c-big{left:3%;width:94%;text-align:center;line-height:1.08;white-space:nowrap}
.c-inner{display:inline-block}
.rw{display:inline-block;white-space:nowrap}
.lt{display:inline-block;padding:.07em .1em .03em;margin:0 .018em;line-height:1;box-shadow:.03em .05em 0 rgba(0,0,0,.28)}
.c-wrap{}
.c-label{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.4em;padding:.6em .85em;font:400 48px 'Archivo Black';color:#1C1C1C;line-height:1.14;text-transform:uppercase;background:#FFFDF3}
.c-label .ic{width:1.4em;height:1.4em;border-radius:50%;padding:.28em;color:#fff;flex:none}
.c-label .badge{color:#fff;border-radius:50%}
.c-shade{position:absolute;background:rgba(0,0,0,.3)}
.c-tape{position:absolute;width:2.6em;height:.66em;background:rgba(236,224,196,.88);box-shadow:0 .02em .05em rgba(0,0,0,.15)}
.c-badge{display:flex;align-items:center;justify-content:center;font:400 120px 'Titan One';color:#FFF6E4;line-height:1}
.c-strip{font:400 40px 'Archivo Black';text-transform:uppercase;padding:.28em .7em;background:#FFFDF3;color:#1C1C1C;white-space:nowrap;box-shadow:.08em .1em 0 rgba(0,0,0,.25)}
.c-list{padding:.7em .9em .65em 1.7em;font:400 40px 'Titan One';color:#1C1C1C;line-height:1.3;background:#FFFDF6;box-shadow:.1em .14em 0 rgba(0,0,0,.25)}
.c-list .t{font-family:'Archivo Black';text-transform:uppercase;margin-bottom:.1em;white-space:nowrap}
.c-list .ck{width:1em;height:1em;flex:none}
.c-list .ck svg{stroke-width:3.6}
.c-margin{position:absolute;left:1.05em;top:0;width:.07em;height:100%;background:rgba(229,72,59,.6)}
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
function icon(name) { var d = D.icons[name]; return d ? '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>' : ""; }
function vars(e, P) { if (!P) return; for (var k in P) if (typeof P[k] === "string" && k.length <= 2) e.style.setProperty("--" + k, P[k]); }
function variant(scene) { var s = D.scenes[scene] || D.scenes[0]; return s ? s.variant : 0; }
function svgEl(tag, attrs, parent) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

var PAL = {
  halo: [{ a: "#8CCFFF", g: "95,175,255", ring: "#A9DCFF", glow: "70,140,255" }, { a: "#CBA8FF", g: "170,120,255", ring: "#DCC6FF", glow: "140,90,255" }, { a: "#7CF5C8", g: "60,220,160", ring: "#B8FFE6", glow: "30,200,140" }, { a: "#FFC77A", g: "255,170,70", ring: "#FFE2B8", glow: "255,140,40" }],
  studio: [{ t: "112,18,48", set: ["#8E1B3D", "#5C0F28", "#2C0713", "#140209"], beam: "255,225,235", floor: "255,150,180" }, { t: "24,46,116", set: ["#1F3F99", "#122766", "#081333", "#020617"], beam: "220,230,255", floor: "140,170,255" }, { t: "10,84,66", set: ["#147A62", "#0C5242", "#062A22", "#01120E"], beam: "220,255,240", floor: "120,255,200" }, { t: "78,22,114", set: ["#6A1F9E", "#451466", "#220934", "#0E0316"], beam: "240,225,255", floor: "200,150,255" }],
  explainer: [{ paper: "#F6F1E6", hl: "rgba(255,221,40,.88)" }, { paper: "#EAF4EC", hl: "rgba(110,226,140,.82)" }, { paper: "#EAF0F9", hl: "rgba(110,185,255,.8)" }, { paper: "#F9ECEC", hl: "rgba(255,140,175,.8)" }],
  ribbon: [["#FF2E88", "#C6FF3D"], ["#2E6BFF", "#FF9A1F"], ["#8B3DFF", "#FFE600"], ["#FF3B30", "#00E0FF"]],
  collage: [{ paper: "#EBDDC5", a: "#E4572E", b: "#2A9D8F", c: "#E9B44C", d: "#1D3557" }, { paper: "#F1E6D2", a: "#2A9D8F", b: "#E9B44C", c: "#E4572E", d: "#1D3557" }, { paper: "#E6D8C0", a: "#1D3557", b: "#E4572E", c: "#F4A6B7", d: "#2A9D8F" }, { paper: "#EFE3CC", a: "#E9B44C", b: "#1D3557", c: "#2A9D8F", d: "#E4572E" }]
};
var NOTES = ["#FFE45E", "#FFB3C7", "#9ED8FF", "#B8F0AE"];
function pal(scene) { var p = PAL[D.look]; return p ? p[variant(scene) % p.length] : null; }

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
/* One line if it fits at all (a second line could end up behind the head), else up to n lines. */
function fitText(e, m, maxW, maxPx, minPx, n) {
  var px = fit(e, maxW, maxPx, minPx, m);
  if (m.getBoundingClientRect().width <= maxW + 1 || n < 2) return px;
  e.style.whiteSpace = "normal"; m.style.maxWidth = maxW + "px"; m.style.whiteSpace = "normal";
  return fitLines(e, m, n, D.W, maxPx * .78, minPx);
}
/* Headings above the head: one line, or two when the band is tall enough for a clearly bigger title. */
function fitHeading(e, m, maxW, maxPx, minPx, bandH) {
  var one = fit(e, maxW, maxPx, minPx, m), oneFits = m.getBoundingClientRect().width <= maxW + 1;
  e.style.whiteSpace = "normal"; m.style.whiteSpace = "normal"; m.style.maxWidth = maxW + "px"; m.style.setProperty("text-wrap", "balance");
  var ok = function (px) {
    e.style.fontSize = px + "px";
    // Two lines at most (cut-out letters sit a little taller than the line height, hence the slack).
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
  var key = accent ? accent.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") : "";
  var done = false;
  parts.forEach(function (w, i) {
    var s = document.createElement("span"); s.className = "w";
    if (key && !done && w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === key) { s.className += " " + (cls || "hl"); done = true; }
    s.textContent = w; c.appendChild(s);
    if (i < parts.length - 1) c.appendChild(document.createTextNode(" "));
  });
}
function headGeo() {
  var x = D.head.x * D.W, y = D.head.y * D.H, w = D.head.w * D.W;
  var top = D.head.top !== undefined && D.head.top !== null ? D.head.top * D.H : y - w * .62;
  return { x: x, y: y, w: w, top: top, chin: Math.min(D.H * .52, y + w * .62) };
}
/* Where a front beat goes: above the head, on the chest, beside the shoulders, or down one side (lists). */
function place(e, slot) {
  var r = e.getBoundingClientRect(), w = r.width, h = r.height, g = G.head, W = D.W, H = D.H;
  var capTop = H * (W > H ? .72 : .6), x, y;
  var low = Math.max(g.chin + H * .03, H * .41);
  // Too tall for the space between the face and the captions: shrink it (beats are sized in em) rather than cover the face.
  var room = capTop - low - H * .012;
  if (slot !== "top" && h > room * 1.05 && room > 0) {
    var px = parseFloat(getComputedStyle(e).fontSize) || 40;
    e.style.fontSize = r3(px * Math.max(.6, room / h)) + "px";
    r = e.getBoundingClientRect(); w = r.width; h = r.height;
  }
  var bottom = capTop - h - H * .012;
  if (slot === "top") { x = (W - w) / 2; y = clamp(g.top - h - H * .025, H * .055, H * .15); }
  else if (slot === "chest") { x = clamp(g.x - w / 2, W * .05, W * .95 - w); y = clamp(Math.max(low, H * .5 - h / 2), H * .3, bottom); }
  else if (slot === "left" || slot === "right") {
    var cx = slot === "left" ? W * .4 : W * .6;
    x = clamp(cx - w / 2, W * .045, W * .955 - w);
    y = clamp(Math.max(low, H * .47 - h / 2), H * .3, bottom);
  } else {
    x = clamp(g.x - w / 2, W * .05, W * .95 - w);
    y = clamp(low, H * .3, bottom);
  }
  e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px";
  return { x: x, y: y, w: w, h: h };
}
/* Lists: shrink until they fit between the chin and the captions. */
function fitHeight(e, minPx) {
  var room = D.H * (D.W > D.H ? .72 : .6) - Math.max(G.head.chin + D.H * .03, D.H * .41) - D.H * .015;
  var px = parseFloat(e.style.fontSize) || 40;
  for (var k = 0; k < 12 && e.getBoundingClientRect().height > room && px > minPx; k++) { px *= .92; e.style.fontSize = r3(px) + "px"; }
}
/* The band above the head, for headings and giant words behind the person. */
function band() { var top = D.H * .045; return { top: top, bottom: Math.max(top + D.H * .075, G.head.top - D.H * .01) }; }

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

/* ---------- accents ---------- */
function burst(pos, color, seed) {
  var ss = [];
  for (var i = 0; i < 5; i++) {
    var s = el("div", "spark"); s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 1.5l2.2 8.3 8.3 2.2-8.3 2.2L12 22.5l-2.2-8.3L1.5 12l8.3-2.2z"/></svg>';
    var ang = (i / 5) * Math.PI * 2 + rnd(seed * 7 + i) * .9 - .4;
    var cx = pos.x + pos.w / 2 + Math.cos(ang) * (pos.w / 2 + 8 * U), cy = pos.y + pos.h / 2 + Math.sin(ang) * (pos.h / 2 + 12 * U);
    var size = (16 + rnd(seed * 3 + i) * 20) * U;
    s.style.width = s.style.height = size + "px"; s.style.left = (cx - size / 2) + "px"; s.style.top = (cy - size / 2) + "px"; s.style.color = color;
    ss.push({ e: s, dx: Math.cos(ang) * 36 * U, dy: Math.sin(ang) * 36 * U, d: rnd(seed + i * 11) * .12 });
    hide(s);
  }
  return function (lt) {
    if (lt < 0 || lt > .85) { ss.forEach(function (x) { hide(x.e); }); return ""; }
    var k = "";
    ss.forEach(function (x) {
      var p = clamp((lt - .1 - x.d) / .55);
      if (p <= 0 || p >= 1) { hide(x.e); return; }
      var s = Math.sin(p * Math.PI);
      show(x.e, r3(s)); x.e.style.transform = "translate(" + r3(x.dx * p) + "px," + r3(x.dy * p) + "px) rotate(" + r3(p * 110) + "deg) scale(" + r3(.25 + s * .9) + ")";
      k += "s" + r3(p);
    });
    return k;
  };
}
/* A hand-drawn arrow from a sticky note toward the speaker (explainer). */
function inkArrow(pos, slot, seed) {
  var g = G.head, left = slot === "left";
  var sx = left ? pos.x + pos.w * .78 : pos.x + pos.w * .22, sy = pos.y - 16 * U;
  var ex = left ? g.x - g.w * .52 : g.x + g.w * .52, ey = Math.min(g.chin - g.w * .12, g.y + g.w * .32);
  if (sy - ey < 70 * U) return null;
  var svg = svgEl("svg", { width: D.W, height: D.H, "class": "x-ink" }); root.appendChild(svg);
  svg.style.position = "absolute"; svg.style.left = "0"; svg.style.top = "0";
  var cx = sx + (ex - sx) * .1 + (left ? -1 : 1) * 30 * U, cy = ey + (sy - ey) * .35;
  var line = svgEl("path", { d: "M" + r3(sx) + " " + r3(sy) + " Q" + r3(cx) + " " + r3(cy) + " " + r3(ex) + " " + r3(ey) }, svg);
  var a = Math.atan2(ey - cy, ex - cx), L = 32 * U;
  var head = svgEl("path", { d: "M" + r3(ex + Math.cos(a + 2.55) * L) + " " + r3(ey + Math.sin(a + 2.55) * L) + " L" + r3(ex) + " " + r3(ey) + " L" + r3(ex + Math.cos(a - 2.55) * L) + " " + r3(ey + Math.sin(a - 2.55) * L) }, svg);
  var len = line.getTotalLength(), hl = 2 * L + 2;
  line.style.strokeDasharray = len; head.style.strokeDasharray = hl;
  hide(svg);
  return function (lt, q) {
    if (lt < 0) { hide(svg); return ""; }
    var p = E.out(clamp(lt / .32)), h = E.out(clamp((lt - .28) / .16));
    show(svg, r3(q));
    line.style.strokeDashoffset = r3(len * (1 - p)); head.style.strokeDashoffset = r3(hl * (1 - h));
    return "a" + r3(p) + "," + r3(h);
  };
}
/* Torn paper edges (collage). */
function torn(seed) {
  var pts = [], n = 16, i;
  for (i = 0; i <= n; i++) pts.push(r3(i / n * 100) + "% " + r3(rnd(seed + i) * 7) + "%");
  for (i = 1; i < 6; i++) pts.push(r3(100 - rnd(seed + 40 + i) * 1.4) + "% " + r3(i / 6 * 100) + "%");
  for (i = n; i >= 0; i--) pts.push(r3(i / n * 100) + "% " + r3(100 - rnd(seed + 80 + i) * 7) + "%");
  for (i = 5; i >= 1; i--) pts.push(r3(rnd(seed + 120 + i) * 1.4) + "% " + r3(i / 6 * 100) + "%");
  return "polygon(" + pts.join(",") + ")";
}
function starburst(points, inner) {
  var pts = [];
  for (var k = 0; k < points * 2; k++) { var r = k % 2 ? inner : 50, a = k * Math.PI / points; pts.push(r3(50 + r * Math.cos(a)) + "% " + r3(50 + r * Math.sin(a)) + "%"); }
  return "polygon(" + pts.join(",") + ")";
}

/* ---------- beats ---------- */
function build(b) {
  switch (b.kind) {
    case "title": return D.look === "ribbon" ? slabTitle(b) : haloTitle(b);
    case "heading": return D.look === "explainer" ? markerWord(b, false) : D.look === "collage" ? ransom(b, false) : goldHeading(b);
    case "big": return b.z === "front" ? slabBig(b) : D.look === "explainer" ? markerWord(b, true) : D.look === "collage" ? ransom(b, true) : giant(b);
    case "chip": return D.look === "ribbon" ? slab(b, false) : chip(b);
    case "card": case "cta":
      return D.look === "explainer" ? note(b) : D.look === "collage" ? label(b) : D.look === "ribbon" ? slab(b, true) : glassCard(b);
    case "number": return D.look === "explainer" ? markerNumber(b) : D.look === "collage" ? stamp(b) : D.look === "ribbon" ? slabNumber(b) : glassNumber(b);
    case "list": return D.look === "explainer" ? noteList(b) : D.look === "collage" ? paperList(b) : D.look === "ribbon" ? slabList(b) : glassList(b);
  }
  return null;
}

/* halo: the hook rises word by word */
function haloTitle(b) {
  var P = pal(b.scene);
  var e = el("div", "h-title"); vars(e, P);
  words(e, b.text, b.accent);
  e.style.width = (D.W * .88) + "px";
  fitLines(e, e, 2, D.W, 104 * U, 56 * U);
  place(e, "top");
  var ws = [].slice.call(e.querySelectorAll(".w"));
  return function (t) {
    var l = life(t, b.start, b.end, .4 + ws.length * .06, .3); if (!l) { hide(e); return ""; }
    show(e, r3(l.q));
    var k = [];
    ws.forEach(function (w, i) {
      var p = clamp((l.t - i * .065) / .38), po = E.out(p);
      w.style.opacity = r3(po);
      w.style.transform = "translateY(" + r3((1 - po) * 42 * U) + "px) scale(" + r3(.84 + .16 * E.back(p)) + ")";
      k.push(r3(p));
    });
    e.style.transform = "translateY(" + r3((1 - l.q) * -24 * U) + "px)";
    return k.join(",") + ":" + r3(l.q);
  };
}
/* halo: glass chip with an icon */
function chip(b) {
  var P = pal(b.scene);
  var e = el("div", "h-chip glass"); vars(e, P);
  if (b.icon) el("div", "ic", e).innerHTML = icon(b.icon);
  words(el("div", "tx", e), b.text, b.accent);
  fit(e, D.W * .88, 68 * U, 40 * U);
  var pos = place(e, b.slot), sp = burst(pos, P.a, b.id);
  var dir = b.slot === "left" ? -1 : b.slot === "right" ? 1 : 0;
  return function (t) {
    var l = life(t, b.start, b.end, .45, .25); if (!l) { hide(e); sp(-1); return ""; }
    var pb = E.back(l.p), po = E.out(l.p), o = po * l.q;
    show(e, r3(o));
    e.style.transform = "translate(" + r3((1 - po) * dir * 90 * U) + "px," + r3((1 - po) * (dir ? 0 : 50 * U) + (1 - l.q) * -16 * U) + "px) scale(" + r3((.55 + .45 * pb) * (1 - (1 - l.q) * .06)) + ")";
    return r3(o) + "," + r3(pb) + sp(l.t);
  };
}
/* halo, studio: a glass card that swings in from its side like a door */
function glassCard(b) {
  var P = pal(b.scene), studio = D.look === "studio";
  var e = el("div", studio ? "s-card sglass" : "h-card glass"); vars(e, P);
  if (b.value) el("div", "badge", e).textContent = b.value;
  else if (b.icon) el("div", "ic", e).innerHTML = icon(b.icon);
  var tx = el("div", "tx", e); words(tx, b.text, b.accent);
  tx.style.maxWidth = (D.W * .6) + "px";
  fitLines(e, tx, 2, D.W * .88, (studio ? 64 : 62) * U, 38 * U);
  var pos = place(e, b.slot === "chest" ? "chest" : b.slot);
  var dir = b.slot === "left" ? -1 : b.slot === "right" ? 1 : 0;
  e.style.transformOrigin = dir < 0 ? "0% 50%" : dir > 0 ? "100% 50%" : "50% 50%";
  var sp = burst(pos, studio ? "#F6CF7A" : P.a, b.id);
  return function (t) {
    var l = life(t, b.start, b.end, .55, .28); if (!l) { hide(e); sp(-1); return ""; }
    var pb = E.backS(l.p), po = E.out(l.p), o = clamp(l.p * 2.4) * l.q;
    show(e, r3(o));
    e.style.transform = "perspective(" + r3(1400 * U) + "px) translate(" + r3(dir * 46 * U * (1 - po)) + "px," + r3((dir ? 0 : 54 * U * (1 - pb)) + (1 - l.q) * -16 * U) + "px) rotateY(" + r3(dir * -72 * (1 - pb)) + "deg) rotateX(" + r3(dir ? 0 : 42 * (1 - pb)) + "deg) scale(" + r3(1 - (1 - l.q) * .05) + ")";
    return r3(o) + "," + r3(pb) + sp(l.t);
  };
}
/* halo, studio: a count-up */
function glassNumber(b) {
  var P = pal(b.scene), studio = D.look === "studio";
  var e = el("div", studio ? "s-num sglass" : "h-num glass"); vars(e, P);
  var v = el("div", "v", e); v.textContent = b.value;
  if (b.text) { var lb = el("div", "l", e); if (b.icon) el("div", "ic", lb).innerHTML = icon(b.icon); el("div", "", lb).textContent = b.text; }
  fit(e, D.W * .84, (studio ? 230 : 190) * U, 90 * U);
  v.style.minWidth = r3(v.getBoundingClientRect().width) + "px";
  var pos = place(e, "chest"), sp = burst(pos, studio ? "#F6CF7A" : P.a, b.id), count = counter(v, b, .75);
  return function (t) {
    var l = life(t, b.start, b.end, .45, .28); if (!l) { hide(e); sp(-1); return ""; }
    var pb = E.back(l.p), o = E.out(l.p) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - pb) * 40 * U + (1 - l.q) * -16 * U) + "px) scale(" + r3(.6 + .4 * pb) + ")";
    return r3(o) + "," + r3(pb) + "," + count(l.t) + sp(l.t);
  };
}
/* halo, studio: a checklist that fills as each item is said */
function glassList(b) {
  var P = pal(b.scene), studio = D.look === "studio";
  var e = el("div", studio ? "s-list sglass" : "h-list glass"); vars(e, P);
  if (b.text) el("div", "t", e).textContent = b.text;
  var rows = (b.items || []).map(function (it) { var row = el("div", "it", e); var ck = el("div", "ck", row); ck.innerHTML = icon("check"); el("div", "", row).textContent = it.text; return { row: row, ck: ck, at: it.at }; });
  fit(e, D.W * .78, 52 * U, 28 * U); fitHeight(e, 26 * U);
  return listFrames(b, e, rows, place(e, "side"));
}
function listFrames(b, e, rows, pos, tilt) {
  var dir = pos.x + pos.w / 2 < D.W / 2 ? -1 : 1;
  return function (t) {
    var l = life(t, b.start, b.end, .42, .3); if (!l) { hide(e); return ""; }
    var po = E.out(l.p); show(e, r3(po * l.q));
    e.style.transform = "translate(" + r3(dir * 70 * U * (1 - po)) + "px," + r3((1 - l.q) * -16 * U) + "px)" + (tilt ? " rotate(" + tilt + "deg)" : "");
    var k = r3(po) + "," + r3(l.q);
    rows.forEach(function (r) {
      var p = clamp((t - r.at) / .3), pe = E.out(p), c = clamp((t - r.at - .08) / .3);
      r.row.style.opacity = r3(pe); r.row.style.transform = "translateX(" + r3(dir * 40 * U * (1 - pe)) + "px)";
      if (r.ck) r.ck.style.transform = "scale(" + r3(c > 0 ? E.back(c) : 0) + ")";
      if (r.draw) r.draw(c);
      k += "," + r3(p) + "," + r3(c);
    });
    return k;
  };
}
/* depth, halo, studio: a giant word behind the head, like a magazine cover */
function giant(b) {
  var P = pal(b.scene);
  var cls = D.look === "depth" ? "d-big v" + variant(b.scene) : D.look === "studio" ? "s-big" : "h-big";
  var box = el("div", cls), span = el("span", "", box); span.textContent = b.text; vars(box, P);
  var size = fit(box, D.W * .94, D.W * (D.look === "depth" ? .44 : .36), D.W * .12, span);
  box.style.top = r3(Math.max(D.H * .03, G.head.top + size * .08 - size * .45)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .45, .3); if (!l) { hide(box); return ""; }
    var p = E.out(l.p), o = p * l.q, s = 1.24 - .24 * p;
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - l.q) * -26 * U) + "px) scale(" + r3(s) + ")";
    box.style.letterSpacing = r3(.07 * (1 - p) - .01) + "em";
    G.shadeO = Math.max(G.shadeO, o);
    return r3(o) + ":" + r3(s);
  };
}
/* studio: a gold heading above the head */
function goldHeading(b) {
  var box = el("div", "s-head"), span = el("span", "", box); span.textContent = b.text.toUpperCase();
  var bd = band(), room = bd.bottom - bd.top;
  var f = fitHeading(box, span, D.W * .9, Math.min(D.W * .17, Math.max(D.W * .11, room * 1.3)), D.W * .06, room);
  var h = span.getBoundingClientRect().height;
  box.style.top = r3(Math.max(D.H * .035, bd.bottom - h + (f.lines === 1 ? f.px * .22 : f.px * .06))) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .55, .32); if (!l) { hide(box); return ""; }
    var p = E.out(l.p), o = p * l.q;
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - p) * 26 * U + (1 - l.q) * -18 * U) + "px) scale(" + r3(1.1 - .1 * p) + ")";
    box.style.letterSpacing = r3(.12 * (1 - p)) + "em";
    return r3(o) + ":" + r3(p);
  };
}
/* explainer: marker writing with a highlighter swipe */
function markerWord(b, big) {
  var P = pal(b.scene);
  var box = el("div", big ? "x-big" : "x-head"), inn = el("span", "in", box), mk = el("span", "mk", inn), tx = el("span", "tx", inn);
  mk.style.background = P.hl; tx.textContent = b.text;
  var bd = band(), room = bd.bottom - bd.top;
  var maxPx = big ? Math.min(D.W * .2, Math.max(D.W * .13, room * 1.1)) : Math.min(D.W * .135, Math.max(D.W * .1, room * 1.15));
  var f = fitHeading(box, tx, D.W * .9, maxPx, D.W * .055, room);
  var h = inn.getBoundingClientRect().height;
  box.style.top = r3(Math.max(D.H * .04, bd.bottom - h + (f.lines === 1 ? f.px * .18 : 0))) + "px";
  var rot = (rnd(b.id + 3) - .5) * 4;
  return function (t) {
    var l = life(t, b.start, b.end, .75, .3); if (!l) { hide(box); return ""; }
    var w = E.inOut(clamp(l.t / .5)), m = E.out(clamp((l.t - .32) / .35));
    show(box, r3(l.q));
    tx.style.clipPath = "inset(-30% " + r3((1 - w) * 100) + "% -30% -6%)";
    mk.style.transform = "scaleX(" + r3(m) + ")";
    box.style.transform = "rotate(" + r3(rot) + "deg) translateY(" + r3((1 - l.q) * -14 * U) + "px)";
    return r3(w) + ":" + r3(m) + ":" + r3(l.q);
  };
}
/* explainer: a sticky note with a taped top and a drawn arrow to the speaker */
function note(b) {
  var e = el("div", "x-note"); e.style.background = NOTES[b.tone % NOTES.length];
  var tp = el("div", "tape", e);
  if (b.value) el("div", "badge", e).textContent = b.value;
  else if (b.icon) el("div", "ic", e).innerHTML = icon(b.icon);
  var tx = el("div", "tx", e); words(tx, b.text, b.accent, "ul");
  tx.style.maxWidth = (D.W * .56) + "px";
  fitLines(e, tx, 3, D.W * .82, 62 * U, 36 * U);
  var pos = place(e, b.slot);
  var side = b.slot === "left" ? -1 : 1, rot = side * (1.5 + rnd(b.id) * 2.5);
  tp.style.transform = "rotate(" + r3(-rot * 1.6) + "deg)";
  var arrow = b.slot === "left" || b.slot === "right" ? inkArrow(pos, b.slot, b.id) : null;
  return function (t) {
    var l = life(t, b.start, b.end, .45, .25); if (!l) { hide(e); if (arrow) arrow(-1); return ""; }
    var pb = E.backS(l.p), o = clamp(l.p * 2) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - pb) * 60 * U + (1 - l.q) * -14 * U) + "px) rotate(" + r3(rot + (1 - pb) * rot * 3) + "deg) scale(" + r3(.7 + .3 * pb) + ")";
    return r3(o) + "," + r3(pb) + (arrow ? arrow(l.t - .3, l.q) : "");
  };
}
/* explainer: a number in marker, circled in red as it lands */
function markerNumber(b) {
  var e = el("div", "x-num"), v = el("div", "v", e), num = el("span", "", v); num.textContent = b.value;
  var svg = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none" }, v);
  var ring = svgEl("path", { d: "M 18 22 C 40 6, 84 8, 94 40 C 102 72, 70 96, 40 92 C 12 88, 2 62, 8 40 C 12 26, 26 14, 52 10", stroke: "#E5483B", "vector-effect": "non-scaling-stroke" }, svg);
  if (b.text) el("div", "l", e).textContent = b.text;
  fit(e, D.W * .84, 200 * U, 90 * U);
  num.style.display = "inline-block"; num.style.minWidth = r3(num.getBoundingClientRect().width) + "px";
  var pos = place(e, "chest"), len = ring.getTotalLength(), count = counter(num, b, .7);
  ring.style.strokeDasharray = len;
  return function (t) {
    var l = life(t, b.start, b.end, .4, .28); if (!l) { hide(e); return ""; }
    var pb = E.backS(l.p), c = E.inOut(clamp((l.t - .45) / .45));
    show(e, r3(clamp(l.p * 2) * l.q));
    e.style.transform = "translateY(" + r3((1 - pb) * 50 * U + (1 - l.q) * -14 * U) + "px) rotate(" + r3(-2 + (1 - pb) * -6) + "deg) scale(" + r3(.75 + .25 * pb) + ")";
    ring.style.strokeDashoffset = r3(len * (1 - c));
    return r3(pb) + "," + r3(c) + "," + r3(l.q) + "," + count(l.t);
  };
}
/* explainer: a checklist on a note, ticks drawn in red */
function noteList(b) {
  var e = el("div", "x-list"); e.style.background = NOTES[(b.tone + 2) % NOTES.length];
  el("div", "tape", e).style.transform = "rotate(3deg)";
  if (b.text) el("div", "t", e).textContent = b.text;
  var rows = (b.items || []).map(function (it) {
    var row = el("div", "it", e), ck = el("div", "ck", row);
    var svg = svgEl("svg", { viewBox: "0 0 24 24" }, ck), p = svgEl("path", { d: "M4.5 12.5l4.5 4.5 10.5-11", fill: "none", stroke: "currentColor" }, svg);
    el("div", "", row).textContent = it.text;
    return { row: row, at: it.at, p: p, draw: null };
  });
  fit(e, D.W * .78, 52 * U, 28 * U); fitHeight(e, 26 * U);
  rows.forEach(function (r) { var len = r.p.getTotalLength(); r.p.style.strokeDasharray = len; r.draw = function (c) { r.p.style.strokeDashoffset = r3(len * (1 - E.out(c))); }; });
  return listFrames(b, e, rows, place(e, "side"), -1.5);
}
/* ribbon: bold slabs that slam in from the side */
function slabEl(text, color, iconName, value, parent) {
  var e = el("div", "r-slab", parent); e.style.background = color; e.style.setProperty("--c", color);
  if (parent) e.style.fontSize = "1em";
  if (value) el("div", "badge", e).textContent = value;
  else if (iconName) el("div", "ic", e).innerHTML = icon(iconName);
  var tx = el("div", "tx", e); tx.textContent = text;
  return { e: e, tx: tx };
}
function slab(b, card) {
  var P = pal(b.scene), col = P[b.tone % 2];
  var s = slabEl(b.text, col, b.icon, b.value);
  if (card) { s.tx.style.maxWidth = (D.W * .66) + "px"; s.tx.style.whiteSpace = "normal"; fitLines(s.e, s.tx, 2, D.W * .9, 70 * U, 38 * U); }
  else fit(s.e, D.W * .9, 78 * U, 40 * U);
  place(s.e, b.slot);
  var dir = b.slot === "left" ? -1 : b.slot === "right" ? 1 : (b.id % 2 ? 1 : -1);
  return slamFrames(b, s.e, dir, 1);
}
function slamFrames(b, e, dir, scale, delay) {
  delay = delay || 0;
  return function (t) {
    var l = life(t, b.start + delay, b.end, .3, .2); if (!l) { hide(e); return ""; }
    var p = E.out5(l.p), squash = Math.sin(clamp((l.t - .22) / .16) * Math.PI) * .05;
    show(e, r3(l.q));
    e.style.transform = "translate(" + r3(dir * (1 - p) * D.W * .95) + "px," + r3((1 - l.q) * -22 * U) + "px) skewX(-7deg) scale(" + r3(scale * (1 + (1 - p) * .3 + squash)) + "," + r3(scale * (1 - squash)) + ")";
    return r3(p) + ":" + r3(squash) + ":" + r3(l.q);
  };
}
function slabTitle(b) {
  var P = pal(b.scene), ws = b.text.toUpperCase().split(/\s+/).filter(Boolean);
  var lines = [], per = ws.length <= 3 ? 1 : ws.length <= 6 ? 2 : 3, n = Math.ceil(ws.length / per);
  for (var i = 0; i < ws.length; i += n) lines.push(ws.slice(i, i + n).join(" "));
  var wrap = el("div", "r-stack"), cols = [P[0], "#FFFFFF", P[1]];
  var slabs = lines.map(function (ln, i) { return slabEl(ln, cols[i % 3], null, null, wrap).e; });
  wrap.style.width = (D.W * .92) + "px";
  slabs.forEach(function (s) { s.style.position = "relative"; });
  fit(wrap, D.W * .92, 92 * U, 44 * U, slabs.reduce(function (a, c) { return c.getBoundingClientRect().width > a.getBoundingClientRect().width ? c : a; }));
  place(wrap, "top");
  var fs = slabs.map(function (s, i) { return slamFrames(b, s, i % 2 ? 1 : -1, 1, i * .12); });
  return function (t) { var l = life(t, b.start, b.end, 1, .2); if (!l) { hide(wrap); fs.forEach(function (f) { f(-1); }); return ""; } show(wrap, 1); return fs.map(function (f) { return f(t); }).join(";"); };
}
function slabNumber(b) {
  var P = pal(b.scene), wrap = el("div", "r-stack");
  var top = slabEl(b.value, P[0], null, null, wrap), lab = b.text ? slabEl(b.text, "#FFFFFF", b.icon, null, wrap) : null;
  top.e.style.position = "relative"; top.e.style.fontSize = "2.4em"; if (lab) lab.e.style.position = "relative";
  fit(wrap, D.W * .88, 76 * U, 34 * U, top.e);
  top.tx.style.minWidth = r3(top.tx.getBoundingClientRect().width) + "px";
  place(wrap, "chest");
  var f1 = slamFrames(b, top.e, -1, 1), f2 = lab ? slamFrames(b, lab.e, 1, 1, .14) : null, count = counter(top.tx, b, .6);
  return function (t) { var l = life(t, b.start, b.end, 1, .2); if (!l) { hide(wrap); f1(-1); if (f2) f2(-1); return ""; } show(wrap, 1); return f1(t) + ";" + (f2 ? f2(t) : "") + ";" + count(l.t); };
}
function slabList(b) {
  var P = pal(b.scene), wrap = el("div", "r-stack l");
  var head = b.text ? slabEl(b.text, "#FFFFFF", null, null, wrap).e : null;
  var rows = (b.items || []).map(function (it, i) { var s = slabEl(it.text, P[i % 2], "check", null, wrap).e; s.style.position = "relative"; return { e: s, at: it.at }; });
  if (head) head.style.position = "relative";
  fit(wrap, D.W * .8, 58 * U, 30 * U, rows.concat(head ? [{ e: head }] : []).reduce(function (a, c) { return c.e.getBoundingClientRect().width > a.e.getBoundingClientRect().width ? c : a; }).e); fitHeight(wrap, 24 * U);
  var pos = place(wrap, "side"), dir = pos.x + pos.w / 2 < D.W / 2 ? -1 : 1;
  var fh = head ? slamFrames(b, head, dir, 1) : null;
  var fr = rows.map(function (r) { return slamFrames({ start: r.at, end: b.end }, r.e, dir, 1); });
  return function (t) { var l = life(t, b.start, b.end, 1, .2); if (!l) { hide(wrap); if (fh) fh(-1); fr.forEach(function (f) { f(-1); }); return ""; } show(wrap, 1); return (fh ? fh(t) : "") + ";" + fr.map(function (f) { return f(t); }).join(";"); };
}
function slabBig(b) {
  var s = slabEl(b.text, "#FFFFFF", null, null);
  s.e.style.boxShadow = ".08em .08em 0 #0B0B0B";
  fit(s.e, D.W * .9, 150 * U, 60 * U);
  place(s.e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .22, .2); if (!l) { hide(s.e); return ""; }
    var p = E.out5(l.p), shake = l.t > .2 && l.t < .5 ? Math.sin(l.t * 90) * (1 - (l.t - .2) / .3) * 8 * U : 0;
    show(s.e, r3(clamp(l.p * 3) * l.q));
    s.e.style.transform = "translate(" + r3(shake) + "px," + r3((1 - l.q) * -20 * U) + "px) skewX(-7deg) scale(" + r3(1.6 - .6 * p) + ") rotate(" + r3((1 - p) * -6) + "deg)";
    return r3(p) + ":" + r3(shake) + ":" + r3(l.q);
  };
}
/* collage: letters cut from magazines */
var CUTFONTS = ["'Archivo Black'", "'Titan One'", "'Anton'", "'Bebas Neue'", "'Poppins'"];
function ransom(b, big) {
  var P = pal(b.scene), box = el("div", big ? "c-big" : "c-head"), inn = el("div", "c-inner", box);
  var cols = [P.a, P.b, P.c, P.d, "#FFFDF3", "#1C1C1C"], letters = [];
  var ws = b.text.toUpperCase().split(/\s+/).filter(Boolean);
  ws.forEach(function (w, wi) {
    var wd = el("span", "rw", inn);
    for (var i = 0; i < w.length; i++) {
      var k = letters.length, seed = b.id * 31 + k * 7, s = el("span", "lt", wd);
      s.textContent = w[i];
      var bg = cols[Math.floor(rnd(seed) * cols.length)], fg = bg === "#FFFDF3" || bg === P.c || bg === "#F4A6B7" || bg === "#E9B44C" ? "#1C1C1C" : "#FFFDF3";
      s.style.background = bg; s.style.color = fg;
      var f = CUTFONTS[Math.floor(rnd(seed + 1) * CUTFONTS.length)]; s.style.fontFamily = f; if (f.indexOf("Poppins") >= 0) s.style.fontWeight = 900;
      s.style.fontSize = r3(.84 + rnd(seed + 3) * .3) + "em";
      letters.push({ e: s, rot: (rnd(seed + 2) - .5) * 14 });
    }
    if (wi < ws.length - 1) inn.appendChild(document.createTextNode(" "));
  });
  var bd = band(), room = bd.bottom - bd.top;
  var maxPx = big ? Math.min(D.W * .19, Math.max(D.W * .12, room * 1.05)) : Math.min(D.W * .13, Math.max(D.W * .095, room * 1.1));
  var f = fitHeading(box, inn, D.W * .92, maxPx, D.W * .05, room);
  var h = inn.getBoundingClientRect().height;
  box.style.top = r3(Math.max(D.H * .04, bd.bottom - h + (f.lines === 1 ? f.px * .18 : 0))) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .4 + letters.length * .03, .3); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var k = [];
    letters.forEach(function (x, i) {
      var p = clamp((l.t - i * .03) / .22), pe = E.backS(p);
      x.e.style.opacity = r3(clamp(p * 3));
      x.e.style.transform = "rotate(" + r3(x.rot + (1 - pe) * 25) + "deg) scale(" + r3(1.8 - .8 * pe) + ")";
      k.push(r3(p));
    });
    box.style.transform = "translateY(" + r3((1 - l.q) * -16 * U) + "px)";
    return k.join(",") + ":" + r3(l.q);
  };
}
/* collage: a torn paper label, taped on */
function label(b) {
  var P = pal(b.scene), cols = [P.a, P.b, P.d];
  var wrap = el("div", "c-wrap"), sh = el("div", "c-shade", wrap), e = el("div", "c-label", wrap);
  wrap.style.width = D.W + "px";
  var poly = torn(b.id * 13 + 5); e.style.clipPath = poly; sh.style.clipPath = poly;
  var ac = cols[b.tone % cols.length];
  if (b.value) { var bd = el("div", "badge", e); bd.textContent = b.value; bd.style.background = ac; }
  else if (b.icon) { var ic = el("div", "ic", e); ic.innerHTML = icon(b.icon); ic.style.background = ac; }
  var tx = el("div", "tx", e); words(tx, b.text, b.accent); tx.style.maxWidth = (D.W * .52) + "px";
  [].slice.call(tx.querySelectorAll(".hl")).forEach(function (h) { h.style.color = ac; });
  fitLines(e, tx, 2, D.W * .86, 60 * U, 34 * U);
  var r = e.getBoundingClientRect();
  wrap.style.width = r3(r.width) + "px"; wrap.style.height = r3(r.height) + "px";
  sh.style.left = r3(10 * U) + "px"; sh.style.top = r3(13 * U) + "px"; sh.style.width = r3(r.width) + "px"; sh.style.height = r3(r.height) + "px";
  var tp = el("div", "c-tape", wrap); tp.style.fontSize = (48 * U) + "px"; tp.style.left = r3(-18 * U) + "px"; tp.style.top = r3(-12 * U) + "px"; tp.style.transform = "rotate(-28deg)";
  var pos = place(wrap, b.slot), side = b.slot === "left" ? -1 : 1, rot = side * (2 + rnd(b.id) * 2.5);
  return function (t) {
    var l = life(t, b.start, b.end, .42, .25); if (!l) { hide(wrap); return ""; }
    var pb = E.backS(l.p);
    show(wrap, r3(clamp(l.p * 3) * l.q));
    wrap.style.transform = "translateY(" + r3((1 - pb) * -70 * U + (1 - l.q) * -14 * U) + "px) rotate(" + r3(rot + (1 - pb) * rot * 5) + "deg) scale(" + r3(1.18 - .18 * pb) + ")";
    return r3(pb) + "," + r3(l.q);
  };
}
/* collage: a rubber-stamp badge for numbers */
function stamp(b) {
  var P = pal(b.scene), wrap = el("div", "c-wrap");
  wrap.style.display = "flex"; wrap.style.flexDirection = "column"; wrap.style.alignItems = "center";
  var bdg = el("div", "c-badge", wrap), v = el("div", "v", bdg); v.textContent = b.value;
  bdg.style.position = "relative"; bdg.style.background = P.a; bdg.style.clipPath = starburst(18, 45.5);
  var strip = b.text ? el("div", "c-strip", wrap) : null; if (strip) { strip.textContent = b.text; strip.style.position = "relative"; strip.style.marginTop = (-18 * U) + "px"; strip.style.transform = "rotate(-3deg)"; }
  // A fixed-size badge (a corner of the frame at most); the number is fitted inside it.
  var d = Math.min(D.W * .42, 380 * U);
  bdg.style.width = bdg.style.height = r3(d) + "px";
  fit(bdg, d * .7, 130 * U, 40 * U, v);
  v.style.minWidth = r3(v.getBoundingClientRect().width) + "px"; v.style.textAlign = "center"; v.style.whiteSpace = "nowrap";
  if (strip) fit(strip, D.W * .8, 50 * U, 26 * U);
  place(wrap, "chest");
  var count = counter(v, b, .5);
  return function (t) {
    var l = life(t, b.start, b.end, .25, .25); if (!l) { hide(wrap); return ""; }
    var p = E.out5(l.p), jolt = l.t > .22 && l.t < .4 ? Math.sin((l.t - .22) / .18 * Math.PI) * 4 * U : 0;
    show(wrap, r3(clamp(l.p * 3) * l.q));
    wrap.style.transform = "translateY(" + r3(jolt + (1 - l.q) * -14 * U) + "px) rotate(" + r3(-8 - (1 - p) * 18) + "deg) scale(" + r3(1.7 - .7 * p) + ")";
    return r3(p) + "," + r3(jolt) + "," + r3(l.q) + "," + count(l.t);
  };
}
/* collage: notebook paper list */
function paperList(b) {
  var P = pal(b.scene), e = el("div", "c-list");
  el("div", "c-margin", e);
  e.style.backgroundImage = "repeating-linear-gradient(180deg,transparent 0,transparent 1.22em,rgba(70,110,190,.28) 1.22em,rgba(70,110,190,.28) 1.3em)";
  if (b.text) el("div", "t", e).textContent = b.text;
  var rows = (b.items || []).map(function (it) {
    var row = el("div", "it", e), ck = el("div", "ck", row); ck.style.color = P.a;
    var svg = svgEl("svg", { viewBox: "0 0 24 24" }, ck), p = svgEl("path", { d: "M4.5 12.5l4.5 4.5 10.5-11", fill: "none", stroke: "currentColor" }, svg);
    el("div", "", row).textContent = it.text;
    return { row: row, at: it.at, p: p, draw: null };
  });
  fit(e, D.W * .78, 48 * U, 26 * U); fitHeight(e, 24 * U);
  rows.forEach(function (r) { var len = r.p.getTotalLength(); r.p.style.strokeDasharray = len; r.draw = function (c) { r.p.style.strokeDashoffset = r3(len * (1 - E.out(c))); }; });
  return listFrames(b, e, rows, place(e, "side"), 2);
}

/* ---------- sets (one still per section) ---------- */
function buildSet() {
  var v = variant(D.scene), P = PAL[D.look][v % 4];
  if (D.look === "studio") {
    el("div", "sbg").style.background = "radial-gradient(ellipse 95% 58% at 50% 36%," + P.set[0] + " 0%," + P.set[1] + " 38%," + P.set[2] + " 72%," + P.set[3] + " 100%)";
    var spots = v % 2 ? [[.02, .3], [.4, .22], [.66, .32]] : [[-.05, .32], [.42, .26], [.7, .3]];
    spots.forEach(function (s, k) { var e = el("div", "beam"); e.style.left = (s[0] * D.W) + "px"; e.style.width = (s[1] * D.W) + "px"; e.style.background = "linear-gradient(90deg,rgba(" + P.beam + ",0),rgba(" + P.beam + ",.08),rgba(" + P.beam + ",0))"; e.style.transform = "rotate(" + ((v % 2 ? -1 : 1) * (15 + k * 2)) + "deg)"; });
    el("div", "floor").style.background = "radial-gradient(ellipse 58% 72% at 50% 100%,rgba(" + P.floor + ",.24),rgba(" + P.floor + ",0) 70%)";
    var orb = el("div", "orb"), O = D.W * .34; orb.style.width = orb.style.height = (2 * O) + "px";
    orb.style.background = "radial-gradient(circle,rgba(255,220,140,.98) 0%,rgba(245,178,70,.62) 32%,rgba(245,178,70,0) 70%)";
    orb.style.left = ((v % 2 ? .26 : .74) * D.W - O) + "px"; orb.style.top = (D.H * (v % 2 ? .2 : .17) - O) + "px"; orb.style.opacity = .88;
    el("div", "vig").style.background = "radial-gradient(ellipse 80% 72% at 50% 44%,rgba(0,0,0,0) 55%,rgba(0,0,0,.6) 100%)";
    return;
  }
  if (D.look === "explainer") {
    el("div", "x-paper").style.background = P.paper;
    el("div", "x-grid").style.backgroundSize = r3(64 * U) + "px " + r3(64 * U) + "px";
    var svg = svgEl("svg", { width: D.W, height: D.H, "class": "x-doodle" }); root.appendChild(svg); svg.style.left = "0"; svg.style.top = "0";
    var shapes = ["M0 30 L12 0 L24 30 L0 12 L24 12 Z", "M0 12 C 8 0, 16 24, 24 12 S 40 0, 48 12", "M12 0 A 12 12 0 1 0 12.01 0", "M0 20 L30 20 M22 12 L30 20 L22 28", "M12 0 V24 M0 12 H24", "M0 0 L24 24 M24 0 L0 24"];
    var spots = [[.07, .08], [.86, .1], [.08, .9], [.88, .88], [.06, .5], [.9, .52]];
    spots.forEach(function (s, k) {
      var d = shapes[(k + v * 2) % shapes.length], sc = (2.4 + rnd(v * 9 + k) * 1.4) * U;
      svgEl("path", { d: d, transform: "translate(" + r3(s[0] * D.W) + " " + r3(s[1] * D.H) + ") scale(" + r3(sc) + ") rotate(" + r3((rnd(v + k) - .5) * 40) + ")", "stroke-width": r3(5 / sc) }, svg);
    });
    el("div", "x-vig");
    return;
  }
  if (D.look === "collage") {
    el("div", "c-paper").style.background = "radial-gradient(ellipse 85% 70% at 50% 40%," + P.paper + " 0%," + P.paper + " 55%,rgba(120,90,50,.35) 100%)," + P.paper;
    var hx = G.head.x, hy = G.head.y;
    var rays = el("div", "c-rays");
    rays.style.background = "repeating-conic-gradient(from " + (v * 9) + "deg at " + r3(hx) + "px " + r3(hy) + "px," + P.c + "33 0deg 7deg,transparent 7deg 14deg)";
    rays.style.webkitMaskImage = "radial-gradient(circle at " + r3(hx) + "px " + r3(hy) + "px,#000 0%,#000 35%,transparent 72%)";
    var dots = el("div", "c-dots");
    dots.style.background = "radial-gradient(circle," + P.d + "38 28%,transparent 31%)"; dots.style.backgroundSize = r3(24 * U) + "px " + r3(24 * U) + "px";
    dots.style.webkitMaskImage = "radial-gradient(circle at " + (v % 2 ? "80% 78%" : "18% 80%") + ",#000 0%,#000 18%,transparent 34%)";
    var scraps = [[-.08, .02, .5, .1, -8], [.62, .06, .5, .09, 7], [-.1, .72, .42, .12, 6], [.66, .8, .5, .1, -9], [.78, .34, .3, .06, 80]];
    var colors = [P.a, P.b, P.c, P.d, "#FFFDF3"];
    scraps.forEach(function (s, k) {
      var e = el("div", ""); var seed = v * 50 + k * 7;
      e.style.left = r3(s[0] * D.W) + "px"; e.style.top = r3(s[1] * D.H) + "px"; e.style.width = r3(s[2] * D.W) + "px"; e.style.height = r3(s[3] * D.H) + "px";
      var c = colors[(k + v) % colors.length]; e.style.background = c;
      if (k === 1 || k === 3) e.style.backgroundImage = "repeating-linear-gradient(45deg,rgba(255,255,255,.22) 0," + "rgba(255,255,255,.22) " + r3(12 * U) + "px,transparent " + r3(12 * U) + "px,transparent " + r3(24 * U) + "px)";
      e.style.clipPath = torn(seed); e.style.transform = "rotate(" + s[4] + "deg)"; e.style.boxShadow = "0 0 0 rgba(0,0,0,0)";
    });
    var st = el("div", ""), sd = 150 * U; st.style.width = st.style.height = r3(sd) + "px"; st.style.left = r3((v % 2 ? .1 : .76) * D.W) + "px"; st.style.top = r3(D.H * .62) + "px";
    st.style.border = r3(6 * U) + "px solid " + P.a + "AA"; st.style.borderRadius = "50%"; st.style.transform = "rotate(-12deg)";
    var inner = el("div", "", st); inner.style.position = "absolute"; inner.style.inset = r3(14 * U) + "px"; inner.style.border = r3(3 * U) + "px dashed " + P.a + "AA"; inner.style.borderRadius = "50%";
    return;
  }
}

/* ---------- loops (one seamless cycle per section) ---------- */
function buildLoop() {
  var v = variant(D.scene), g = G.head, L = D.loopSeconds || 3;
  if (D.look === "halo") {
    var P = PAL.halo[v % 4], R = Math.max(D.W * .2, Math.min(D.W * .36, g.w * .95)), Gr = R * 1.9;
    var glow = el("div", "glow"); glow.style.width = glow.style.height = (2 * Gr) + "px"; glow.style.left = (g.x - Gr) + "px"; glow.style.top = (g.y - Gr) + "px";
    glow.style.background = "radial-gradient(circle,rgba(" + P.glow + ",.5) 0%,rgba(" + P.glow + ",.2) 42%,rgba(" + P.glow + ",0) 70%)";
    // The wide bloom is a gradient ring (cheap to draw); only a tight glow uses a blurred shadow.
    var B = R + 110 * U, bloom = el("div", "glow"); bloom.style.width = bloom.style.height = (2 * B) + "px"; bloom.style.left = (g.x - B) + "px"; bloom.style.top = (g.y - B) + "px";
    bloom.style.background = "radial-gradient(circle closest-side,rgba(" + P.glow + ",0) " + r3((R - 70 * U) / B * 100) + "%,rgba(" + P.glow + ",.5) " + r3(R / B * 100) + "%,rgba(" + P.glow + ",.16) " + r3((R + 50 * U) / B * 100) + "%,rgba(" + P.glow + ",0) 100%)";
    var ring = el("div", "ring"); ring.style.width = ring.style.height = (2 * R) + "px"; ring.style.left = (g.x - R) + "px"; ring.style.top = (g.y - R) + "px";
    ring.style.border = "11px solid " + P.ring; ring.style.boxShadow = "0 0 18px 5px rgba(" + P.g + ",.95),inset 0 0 20px 5px rgba(" + P.g + ",.72)";
    var arc = el("div", "arc"); arc.style.width = arc.style.height = (2 * R + 6) + "px"; arc.style.left = (g.x - R - 3) + "px"; arc.style.top = (g.y - R - 3) + "px";
    items.push(function (t) {
      var s = 1 + .014 * Math.sin(t * Math.PI * 2 / L);
      glow.style.transform = bloom.style.transform = ring.style.transform = "scale(" + r3(s) + ")";
      arc.style.transform = "scale(" + r3(s) + ") rotate(" + r3((t / L * 360) % 360) + "deg)";
      return r3(t);
    });
    return;
  }
  if (D.look === "ribbon") {
    var P2 = PAL.ribbon[v % 4], text = (D.loopText || "WATCH THIS").toUpperCase();
    var bands = [{ y: g.y - g.w * .1, rot: -11, h: .085, c: P2[0], fg: "#0B0B0B", dir: -1 }, { y: g.chin + D.H * .1, rot: 8, h: .07, c: P2[1], fg: "#0B0B0B", dir: 1 }];
    var parts = bands.map(function (B) {
      var band = el("div", "r-band"), hpx = B.h * D.H;
      band.style.height = r3(hpx) + "px"; band.style.top = r3(B.y - hpx / 2) + "px"; band.style.background = B.c; band.style.transform = "rotate(" + B.rot + "deg)";
      var track = el("div", "r-track", band);
      var unit = el("div", "r-unit", track); unit.style.fontSize = r3(hpx * .58) + "px"; unit.style.color = B.fg; unit.innerHTML = ""; unit.textContent = text; var star = document.createElement("i"); star.textContent = "★"; unit.appendChild(star);
      var uw = unit.getBoundingClientRect().width, need = Math.ceil((D.W * 1.7) / uw) + 2;
      for (var k = 1; k < need; k++) track.appendChild(unit.cloneNode(true));
      return { track: track, uw: uw, dir: B.dir };
    });
    items.push(function (t) {
      parts.forEach(function (p) { var x = (t / L) * p.uw; p.track.style.transform = "translateX(" + r3(p.dir < 0 ? -x : x - p.uw) + "px)"; });
      return r3(t);
    });
    return;
  }
}

window.__init = function (data) {
  D = data; root = document.getElementById("root");
  root.style.width = D.W + "px"; root.style.height = D.H + "px";
  document.body.style.width = D.W + "px"; document.body.style.height = D.H + "px";
  U = Math.min(D.W, D.H) / 1080;
  G.head = headGeo();
  if (D.part === "bg") return buildSet();
  if (D.part === "loop") return buildLoop();
  var shade = null;
  if (D.look === "depth") { shade = el("div", "d-shade"); shade.style.background = "radial-gradient(ellipse 88% 36% at " + (D.head.x * 100) + "% " + (D.head.y * 100) + "%, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 72%)"; hide(shade); }
  D.beats.forEach(function (b) { var f = build(b); if (f) items.push(f); });
  if (shade) items.push(function () { var o = r3(G.shadeO * .9); if (o <= 0) { hide(shade); return ""; } show(shade, o); return "sh" + o; });
};
/* The rows this layer ever draws in (plus room for movement and shadows), so the capture can skip the rest. */
window.__bounds = function () {
  if (D.part === "bg") return null;
  var y0 = Infinity, y1 = -Infinity, kids = root.children;
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.classList.contains("d-shade")) return null;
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
  var m = 150 * U;
  y0 = Math.max(0, Math.floor((y0 - m) / 2) * 2); y1 = Math.min(D.H, Math.ceil((y1 + m) / 2) * 2);
  return y1 - y0 > D.H * .85 ? null : { y: y0, h: y1 - y0 };
};
window.__frame = function (t) {
  if (D.part === "bg") return "still";
  G.shadeO = 0;
  var k = [];
  for (var i = 0; i < items.length; i++) { var s = items[i](t); if (s) k.push(i + ":" + s); }
  return k.join("|") || "empty";
};
`;

export function designPage(): string {
  const face = (family: string, file: string, weight = 400) => `@font-face{font-family:'${family}';src:url('${fontUrl(file)}');font-weight:${weight};font-display:block}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${face("Anton", "Anton-Regular.ttf")}
${face("Poppins", "Poppins-SemiBold.ttf", 600)}
${face("Poppins", "Poppins-Bold.ttf", 700)}
${face("Poppins", "Poppins-ExtraBold.ttf", 800)}
${face("Poppins", "Poppins-Black.ttf", 900)}
${face("Permanent Marker", "PermanentMarker-Regular.ttf")}
${face("Archivo Black", "ArchivoBlack-Regular.ttf")}
${face("Titan One", "TitanOne-Regular.ttf")}
${face("Bebas Neue", "BebasNeue-Regular.ttf")}
${CSS}
</style></head><body><div id="root"></div><script>${JS}</script></body></html>`;
}

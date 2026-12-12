/**
 * The page every designed look is drawn on (engine/design.ts has the data). Data arrives through window.__init (which
 * can be called again with new data); window.__frame(t) draws moment t and returns a short key of what it drew (same
 * key = same picture, so the capture reuses the last frame). No clocks or CSS transitions: every frame is computed
 * from t, so renders are identical.
 *
 * Parts: "beats" = the beats (the render draws each beat on its own, its times starting at 0; the editor's preview
 * draws them all), "set" = one section's background (a still), "loop" = one seamless cycle of a section's loop (the
 * halo ring, the ribbons). window.__bounds() says which rows the drawing uses, so the capture can skip the rest.
 *
 * Pure: no Node imports (the editor's preview loads it too).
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

/* Depth word and its variants: one giant word behind the head */
.d-big,.sl-big,.g-big{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.9;white-space:nowrap}
.d-big span,.sl-big span,.g-big span{display:inline-block;-webkit-background-clip:text;background-clip:text;color:transparent}
.d-big span{filter:drop-shadow(0 16px 34px rgba(0,0,0,.38))}
.d-big.v0 span{background-image:linear-gradient(180deg,#FFFCD0 0%,#FFE95A 42%,#F7C600 100%)}
.d-big.v1 span{background-image:linear-gradient(180deg,#FFFFFF 0%,#EEF2FA 50%,#BFCBE0 100%)}
.d-big.v2 span{background-image:linear-gradient(180deg,#E9FDFF 0%,#86E9FF 45%,#2EA6FF 100%)}
.d-big.v3 span{background-image:linear-gradient(180deg,#FFE3EC 0%,#FF8FB3 45%,#FF3D7F 100%)}
.sl-big span{filter:drop-shadow(.035em .045em 0 rgba(8,8,10,.92)) drop-shadow(0 18px 30px rgba(0,0,0,.45))}
.sl-big.v0 span{background-image:linear-gradient(180deg,#FFFFFF 0%,#FFFFFF 55%,#D9DEE8 100%)}
.sl-big.v1 span{background-image:linear-gradient(180deg,#FFF35C 0%,#FFE000 55%,#FFB800 100%)}
.sl-big.v2 span{background-image:linear-gradient(180deg,#FF7A6B 0%,#FF3B30 55%,#D9141F 100%)}
.sl-big.v3 span{background-image:linear-gradient(180deg,#B9FBFF 0%,#3DEBFF 55%,#00B4E6 100%)}
.sl-flash{border-radius:50%}
.g-big span{background-repeat:no-repeat;background-size:260% 100%,100% 100%;filter:drop-shadow(0 3px 0 rgba(90,56,8,.55)) drop-shadow(0 18px 34px rgba(0,0,0,.5))}
.g-big.v0 span{background-image:linear-gradient(104deg,rgba(255,255,255,0) 42%,rgba(255,251,230,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#FFF4C9 0%,#F6D47C 26%,#D9A440 50%,#F9E092 68%,#B37C22 100%)}
.g-big.v1 span{background-image:linear-gradient(104deg,rgba(255,255,255,0) 42%,rgba(255,253,240,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#FFFBEA 0%,#F3E2B0 28%,#CDB173 52%,#F6E9C4 70%,#A88A4E 100%)}
.g-big.v2 span{background-image:linear-gradient(104deg,rgba(255,255,255,0) 42%,rgba(255,240,236,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#FFE9E0 0%,#F4BFA6 28%,#C98466 52%,#F6D2BF 70%,#9C5A40 100%)}
.g-big.v3 span{background-image:linear-gradient(104deg,rgba(255,255,255,0) 42%,rgba(255,244,214,.95) 50%,rgba(255,255,255,0) 58%),linear-gradient(180deg,#FFE8A8 0%,#F2B940 26%,#B9781A 50%,#F0C55A 68%,#8A5208 100%)}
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
.hl-thin{left:6%;width:88%;text-align:center;font-family:'Inter','Noto Sans Devanagari';font-weight:300;letter-spacing:.26em;text-transform:uppercase;color:#fff;line-height:1.2;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.55),0 2px 10px rgba(0,0,0,.4),0 3px 22px rgba(0,0,0,.45)}
.hl-thin>span{display:inline-block;padding-left:.26em}
.hl-thin.two{white-space:normal;text-wrap:balance}
.hl-thin .k{font-weight:600;color:#FF7347}
.hl-thin .w{display:inline-block}
.g-rule{height:3px;border-radius:2px;background:linear-gradient(90deg,rgba(246,212,124,0),#F6D47C 30%,#FFF4C9 50%,#F6D47C 70%,rgba(246,212,124,0));transform-origin:50% 50%}

/* halo */
.h-title{text-align:center;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:800;line-height:1.08;letter-spacing:-.01em}
.h-title .w{margin:0 .1em;text-shadow:0 0 .32em rgba(var(--g),.8),0 .06em .3em rgba(0,0,0,.6)}
.hl{color:var(--a)}
.glass{background:linear-gradient(140deg,rgba(30,44,92,.92),rgba(8,12,34,.9));border:.04em solid rgba(var(--g),.7);box-shadow:0 .3em .9em rgba(0,0,0,.5),0 0 .7em rgba(var(--g),.35),inset 0 .035em 0 rgba(255,255,255,.3),inset 0 -.06em .2em rgba(0,0,0,.35)}
.h-chip{display:inline-flex;align-items:center;gap:.34em;padding:.26em .82em .26em .28em;border-radius:999px;color:#fff;font:700 54px 'Poppins','Noto Sans Devanagari';white-space:nowrap;line-height:1.12}
.h-chip .ic{width:1.45em;height:1.45em;border-radius:50%;padding:.3em;background:radial-gradient(circle at 32% 28%,#fff 0%,var(--a) 72%);color:#0A1636;flex:none;box-shadow:0 0 .45em rgba(var(--g),.75)}
.h-card{display:flex;align-items:center;gap:.5em;padding:.46em .82em .46em .46em;border-radius:.6em;color:#fff;font:700 50px 'Poppins','Noto Sans Devanagari';line-height:1.14}
.h-card .ic{width:1.9em;height:1.9em;border-radius:.48em;padding:.42em;background:linear-gradient(140deg,#fff,var(--a));color:#0A1636;flex:none}
.h-card .badge{background:linear-gradient(140deg,#fff,var(--a));color:#0A1636}
.h-num{display:flex;flex-direction:column;align-items:center;padding:.06em .42em .2em;border-radius:.24em;font:900 150px 'Poppins','Noto Sans Devanagari';line-height:1.08}
.h-num .v{white-space:nowrap;background:linear-gradient(180deg,#fff 25%,var(--a) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;text-align:center}
.h-num .l{font-size:.27em;font-weight:700;color:rgba(255,255,255,.95);white-space:nowrap;display:flex;align-items:center;gap:.3em}
.h-num .l .ic{width:1.1em;height:1.1em;color:var(--a)}
.h-list{padding:.6em .8em .46em;border-radius:.55em;color:#fff;font:700 44px 'Poppins','Noto Sans Devanagari';line-height:1.18}
.h-list .t{font-weight:800;color:var(--a);margin-bottom:.2em;white-space:nowrap}
.it{display:flex;align-items:center;gap:.42em;margin:.3em 0;white-space:nowrap}
.h-list .ck{width:1.15em;height:1.15em;border-radius:50%;padding:.22em;background:var(--a);color:#0A1636;flex:none}
.h-big{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';line-height:.92;white-space:nowrap}
.h-big span{display:inline-block;background:linear-gradient(180deg,#fff 0%,#fff 38%,var(--a) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 .08em rgba(var(--g),.6)) drop-shadow(0 12px 24px rgba(0,0,0,.4))}
.glow,.ring,.arc,.orbit,.dot{border-radius:50%}
.arc{background:conic-gradient(from 0deg,rgba(255,255,255,0) 0deg,rgba(255,255,255,.98) 26deg,rgba(255,255,255,0) 84deg);-webkit-mask:radial-gradient(circle closest-side,transparent calc(100% - 19px),#000 calc(100% - 14px),#000 calc(100% - 3px),transparent 100%)}

/* studio */
.sbg,.vig,.spot{left:0;top:0;width:100%;height:100%}
.floor{left:-15%;width:130%;bottom:-8%;height:36%}
.beam{top:-12%;height:130%}
.orb,.bokeh{border-radius:50%}
.s-head,.s-big{left:5%;width:90%;text-align:center;font-family:'Anton','Noto Sans Devanagari';line-height:.98;white-space:nowrap}
.s-head span,.s-big span,.s-num .v{display:inline-block;background:linear-gradient(180deg,#FFF3CC 0%,#F6D27E 42%,#D9982E 78%,#F2C46A 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.s-head span,.s-big span{filter:drop-shadow(0 4px 0 rgba(80,40,0,.35)) drop-shadow(0 12px 28px rgba(0,0,0,.5))}
.sglass{background:linear-gradient(140deg,rgba(var(--t),.94),rgba(14,6,10,.9));border:.035em solid rgba(246,210,126,.75);box-shadow:0 .4em 1.1em rgba(0,0,0,.5),inset 0 .03em 0 rgba(255,255,255,.35)}
.s-card{display:flex;align-items:center;gap:.45em;padding:.42em .78em .42em .42em;border-radius:.5em;color:#FFF5DE;font:800 54px 'Poppins','Noto Sans Devanagari';line-height:1.12}
.s-card .ic{width:1.75em;height:1.75em;border-radius:.42em;padding:.38em;background:linear-gradient(160deg,#FFF3CC,#E0A33E);color:#2A0A12;flex:none}
.s-card .badge{background:linear-gradient(160deg,#FFF3CC,#E0A33E);color:#2A0A12}
.s-card .hl{color:#F6D27E}
.s-num{display:flex;flex-direction:column;align-items:center;padding:.02em .5em .18em;border-radius:.22em;font:400 180px 'Anton','Noto Sans Devanagari';line-height:1.05}
.s-num .v{white-space:nowrap}
.s-num .l{font:700 .24em 'Poppins','Noto Sans Devanagari';color:#FFF5DE;white-space:nowrap;display:flex;align-items:center;gap:.3em}
.s-num .l .ic{width:1.1em;height:1.1em;color:#F6D27E}
.s-list{padding:.6em .82em .46em;border-radius:.5em;color:#FFF5DE;font:700 44px 'Poppins','Noto Sans Devanagari';line-height:1.18}
.s-list .t{font:400 1.25em 'Anton','Noto Sans Devanagari';color:#F6D27E;margin-bottom:.12em;white-space:nowrap;letter-spacing:.02em}
.s-list .ck{width:1.15em;height:1.15em;border-radius:.3em;padding:.2em;background:linear-gradient(160deg,#FFF3CC,#E0A33E);color:#2A0A12;flex:none}

/* explainer */
.x-paper,.x-grid,.x-vig{left:0;top:0;width:100%;height:100%}
.x-grid{background-image:linear-gradient(rgba(40,55,80,.085) 2px,transparent 2px),linear-gradient(90deg,rgba(40,55,80,.085) 2px,transparent 2px)}
.x-vig{background:radial-gradient(ellipse 92% 76% at 50% 44%,rgba(0,0,0,0) 60%,rgba(70,50,20,.18) 100%)}
.x-doodle path{fill:none;stroke:rgba(40,40,40,.16);stroke-linecap:round;stroke-linejoin:round}
.x-head,.x-big{left:4%;width:92%;text-align:center;font-family:'Permanent Marker','Noto Sans Devanagari';color:#151515;line-height:1.08;white-space:nowrap}
.x-strip{background:#FFFDF6;padding:.12em .42em .18em;box-shadow:0 .14em .3em rgba(0,0,0,.2)}
.in{position:relative;display:inline-block;z-index:0}
.in .tx{display:inline-block}
.mk{position:absolute;left:-.14em;right:-.14em;bottom:.08em;height:.42em;border-radius:.12em;transform-origin:0 50%;z-index:-1}
.x-note{display:flex;align-items:center;gap:.38em;padding:.62em .74em .64em;font:400 52px 'Permanent Marker','Noto Sans Devanagari';color:#151515;line-height:1.14;text-transform:uppercase;box-shadow:0 .35em .55em rgba(0,0,0,.2),0 .04em .08em rgba(0,0,0,.2)}
.x-note .ic{width:1.25em;height:1.25em;color:#151515;flex:none}
.x-note .ic svg{stroke-width:2.6}
.x-note .badge{border:.07em solid #151515;border-radius:50%;font-family:'Permanent Marker';font-weight:400}
.x-note .ul{background:linear-gradient(transparent 62%,rgba(229,72,59,.55) 62%,rgba(229,72,59,.55) 88%,transparent 88%)}
.tape{position:absolute;top:-.3em;left:50%;width:2.4em;height:.6em;margin-left:-1.2em;background:rgba(255,255,255,.62);box-shadow:0 .02em .05em rgba(0,0,0,.12)}
.x-ink path{fill:none;stroke:#151515;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}
.x-num{display:flex;flex-direction:column;align-items:center;font:400 170px 'Permanent Marker','Noto Sans Devanagari';color:#151515;line-height:1.02}
.x-num .v{white-space:nowrap;position:relative;display:inline-block;padding:0 .22em}
.x-num .v svg{position:absolute;left:-6%;top:-14%;width:112%;height:128%}
.x-num .v svg path{fill:none;stroke-width:7;stroke-linecap:round}
.x-num .l{font:700 .26em 'Poppins','Noto Sans Devanagari';color:#151515;white-space:nowrap;margin-top:.12em;padding:.1em .5em;background:rgba(255,255,255,.85);border-radius:.3em}
.x-num.on-person{background:#FFFDF6;padding:.08em .3em .2em;border-radius:.06em;box-shadow:0 .06em .14em rgba(0,0,0,.22)}
.x-list{padding:.7em .85em .6em;font:400 44px 'Permanent Marker','Noto Sans Devanagari';color:#151515;line-height:1.15;box-shadow:0 .35em .55em rgba(0,0,0,.18),0 .04em .08em rgba(0,0,0,.2)}
.x-list .t{font-size:1.12em;margin-bottom:.15em;white-space:nowrap}
.x-list .ck{width:1.05em;height:1.05em;border:.08em solid #151515;border-radius:.14em;padding:.04em;color:#E5483B;flex:none}
.x-list .ck svg{stroke-width:3.4}

/* ribbon */
.r-band{left:-30%;width:160%;display:flex;align-items:center;overflow:hidden;white-space:nowrap;box-shadow:0 .25em .7em rgba(0,0,0,.4)}
.r-band:after{content:"";position:absolute;left:0;right:0;top:0;bottom:0;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 40%,rgba(0,0,0,0) 70%,rgba(0,0,0,.16))}
.r-track{display:flex;white-space:nowrap}
.r-unit{flex:none;font-family:'Archivo Black','Noto Sans Devanagari';text-transform:uppercase;padding:0 .3em;line-height:1;letter-spacing:.01em}
.r-unit i{font-style:normal;padding-left:.6em;font-size:.8em;vertical-align:.08em}
.r-slab{display:inline-flex;align-items:center;gap:.28em;padding:.1em .38em .12em;color:#0B0B0B;font:400 64px 'Archivo Black','Noto Sans Devanagari';text-transform:uppercase;white-space:nowrap;line-height:1.12;box-shadow:.11em .11em 0 #0B0B0B}
.r-slab .ic{width:.95em;height:.95em;color:#0B0B0B;flex:none}
.r-slab .ic svg{stroke-width:2.8}
.r-slab .badge{background:#0B0B0B;color:var(--c);border-radius:.12em}
.r-stack{display:flex;flex-direction:column;align-items:center;gap:.14em}
.r-stack.l{align-items:flex-start}

/* collage */
.c-paper,.c-dots,.c-rays,.c-fiber{left:0;top:0;width:100%;height:100%}
.c-head,.c-big{left:3%;width:94%;text-align:center;line-height:1.08;white-space:nowrap}
.c-inner{display:inline-block}
.rw{display:inline-block;white-space:nowrap}
.lt{display:inline-block;padding:.07em .1em .03em;margin:0 .018em;line-height:1;box-shadow:.03em .05em 0 rgba(0,0,0,.28)}
.c-label{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.4em;padding:.6em .85em;font:400 48px 'Archivo Black','Noto Sans Devanagari';color:#1C1C1C;line-height:1.14;text-transform:uppercase;background:#FFFDF3}
.c-label .ic{width:1.4em;height:1.4em;border-radius:50%;padding:.28em;color:#fff;flex:none}
.c-label .badge{color:#fff;border-radius:50%}
.c-shade{position:absolute;background:rgba(0,0,0,.3)}
.c-tape{position:absolute;width:2.6em;height:.66em;background:rgba(236,224,196,.88);box-shadow:0 .02em .05em rgba(0,0,0,.15)}
.c-badge{display:flex;align-items:center;justify-content:center;font:400 120px 'Titan One','Noto Sans Devanagari';color:#FFF6E4;line-height:1}
.c-strip{font:400 40px 'Archivo Black','Noto Sans Devanagari';text-transform:uppercase;padding:.28em .7em;background:#FFFDF3;color:#1C1C1C;white-space:nowrap;box-shadow:.08em .1em 0 rgba(0,0,0,.25)}
.c-list{padding:.7em .9em .65em 1.7em;font:400 40px 'Titan One','Noto Sans Devanagari';color:#1C1C1C;line-height:1.3;background:#FFFDF6;box-shadow:.1em .14em 0 rgba(0,0,0,.25)}
.c-list .t{font-family:'Archivo Black','Noto Sans Devanagari';text-transform:uppercase;margin-bottom:.1em;white-space:nowrap}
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
function icon(name) { var d = D.icons && D.icons[name]; return d ? '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>' : ""; }
function vars(e, P) { if (!P) return; for (var k in P) if (typeof P[k] === "string" && k.length <= 2) e.style.setProperty("--" + k, P[k]); }
function svgEl(tag, attrs, parent) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

var PAL = {
  halo: [{ a: "#8CCFFF", g: "95,175,255", ring: "#BFE6FF", glow: "70,140,255" }, { a: "#CBA8FF", g: "170,120,255", ring: "#E2D0FF", glow: "140,90,255" }, { a: "#7CF5C8", g: "60,220,160", ring: "#C4FFE9", glow: "30,200,140" }, { a: "#FFC77A", g: "255,170,70", ring: "#FFE6C2", glow: "255,140,40" }],
  studio: [{ t: "112,18,48", set: ["#9A1F44", "#62102B", "#2C0713", "#120208"], beam: "255,225,235", floor: "255,150,180" }, { t: "24,46,116", set: ["#2448A8", "#14296B", "#081333", "#020614"], beam: "220,230,255", floor: "140,170,255" }, { t: "10,84,66", set: ["#178468", "#0D5444", "#062A22", "#01100C"], beam: "220,255,240", floor: "120,255,200" }, { t: "78,22,114", set: ["#7322A8", "#47156A", "#220934", "#0D0314"], beam: "240,225,255", floor: "200,150,255" }],
  explainer: [{ paper: "#F6F1E6", hl: "rgba(255,221,40,.88)" }, { paper: "#EAF4EC", hl: "rgba(110,226,140,.82)" }, { paper: "#EAF0F9", hl: "rgba(110,185,255,.8)" }, { paper: "#F9ECEC", hl: "rgba(255,140,175,.8)" }],
  ribbon: [["#FF2E88", "#C6FF3D"], ["#2E6BFF", "#FF9A1F"], ["#8B3DFF", "#FFE600"], ["#FF3B30", "#00E0FF"]],
  collage: [{ paper: "#EBDDC5", a: "#E4572E", b: "#2A9D8F", c: "#E9B44C", d: "#1D3557" }, { paper: "#F1E6D2", a: "#2A9D8F", b: "#E9B44C", c: "#E4572E", d: "#1D3557" }, { paper: "#E6D8C0", a: "#1D3557", b: "#E4572E", c: "#F4A6B7", d: "#2A9D8F" }, { paper: "#EFE3CC", a: "#E9B44C", b: "#1D3557", c: "#2A9D8F", d: "#E4572E" }]
};
var NOTES = ["#FFE45E", "#FFB3C7", "#9ED8FF", "#B8F0AE"];
function palOf(v) { var p = PAL[D.look]; return p ? p[(v || 0) % p.length] : null; }
function pal(b) { return palOf(b.variant); }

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
/* The band above the head, for headings and giant words behind the person. */
function band() { var top = D.H * .045; return { top: top, bottom: Math.max(top + D.H * .075, G.head.top - D.H * .01) }; }
/* A heading in front, on the chest (no room above the head): sized to the room, never the face. */
function chestHeading(box, m, maxPx) {
  box.style.left = "0"; box.style.width = "auto";
  var Z = zone();
  fitHeading(box, m, D.W * .88, maxPx, D.W * .05, Math.min(D.H * .16, Z.bottom - Z.top));
  return place(box, "chest");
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
function inkArrow(pos, slot) {
  var g = G.head, left = slot === "left", side = left ? -1 : 1;
  var sx = left ? pos.x + pos.w * .2 : pos.x + pos.w * .8, sy = pos.y - 16 * U;
  var ex = g.x + side * g.w * .62, ey = Math.min(g.chin - g.w * .1, g.y + g.w * .34);
  // Room beside the head for it, and a start on the outer side of the head: otherwise no arrow.
  if (sy - ey < 70 * U || ex < 40 * U || ex > D.W - 40 * U || side * (sx - g.x) < g.w * .3) return null;
  var svg = svgEl("svg", { width: D.W, height: D.H, "class": "x-ink" }); root.appendChild(svg);
  svg.style.position = "absolute"; svg.style.left = "0"; svg.style.top = "0";
  var cx = left ? Math.max(40 * U, Math.min(sx, ex) - 60 * U) : Math.min(D.W - 40 * U, Math.max(sx, ex) + 60 * U), cy = ey + (sy - ey) * .45;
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
  if (L === "depth" || L === "slam" || L === "gold") return giant(b);
  switch (b.kind) {
    case "title": return L === "ribbon" ? slabTitle(b) : haloTitle(b);
    case "heading": return L === "explainer" ? markerWord(b, false) : L === "collage" ? ransom(b, false) : goldHeading(b);
    case "big":
      if (L === "explainer" || L === "collage") return L === "explainer" ? markerWord(b, true) : ransom(b, true);
      // In front (no room above the head while it's up): the look's own title style, on the chest.
      return b.z !== "front" ? giant(b) : L === "ribbon" ? slabBig(b) : L === "studio" ? goldHeading(b) : haloTitle(b);
    case "chip": return L === "ribbon" ? slab(b, false) : chip(b);
    case "card": case "cta":
      return L === "explainer" ? note(b) : L === "collage" ? label(b) : L === "ribbon" ? slab(b, true) : glassCard(b);
    case "number": return L === "explainer" ? markerNumber(b) : L === "collage" ? stamp(b) : L === "ribbon" ? slabNumber(b) : glassNumber(b);
    case "list": return L === "explainer" ? noteList(b) : L === "collage" ? paperList(b) : L === "ribbon" ? slabList(b) : glassList(b);
  }
  return null;
}

/* Depth word, Slam word, Gold word; and the giant words of Halo and Studio: a word behind the head, like a magazine cover. */
var SLAM = .13;
/* A giant word's time on screen (life) and how solid it is at t (o), by look: its shade follows it. Null while it's off
   screen. */
function bigLife(L, b, t) {
  var l = L === "slam" ? life(t, b.start, b.end, SLAM, .2) : L === "gold" ? life(t, b.start, b.end, .7, .35)
    : L === "headline" ? life(t, b.start, b.end, .42, .16) : L === "chrome" ? life(t, b.start, b.end, .5, .3) : life(t, b.start, b.end, .45, .3);
  if (l) l.o = (L === "slam" ? clamp(l.t / .05) : L === "gold" ? clamp(l.t / .32) : L === "headline" ? clamp(l.t / .16) : L === "chrome" ? clamp(l.t / .2) : E.out(l.p)) * l.q;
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
function giant(b) {
  var L = D.look, P = pal(b), v = (b.variant || 0) % 4;
  var cls = L === "depth" ? "d-big v" + v : L === "slam" ? "sl-big v" + v : L === "gold" ? "g-big v" + v : L === "studio" ? "s-big" : "h-big";
  var flash = L === "slam" ? el("div", "sl-flash") : null;
  var box = el("div", cls), span = el("span", "", box); span.textContent = b.text; vars(box, P);
  var size = fit(box, D.W * .94, D.W * (L === "depth" || L === "slam" ? .44 : L === "gold" ? .4 : .36), D.W * .12, span);
  var top = Math.max(D.H * .03, G.head.top + size * .08 - size * .45);
  box.style.top = r3(top) + "px";
  if (L === "slam") {
    var fr = span.getBoundingClientRect(), fw = Math.max(fr.width * 1.15, D.W * .6), fh = fr.height * 1.6;
    flash.style.width = r3(fw) + "px"; flash.style.height = r3(fh) + "px";
    flash.style.left = r3(D.W / 2 - fw / 2) + "px"; flash.style.top = r3(top + fr.height / 2 - fh / 2) + "px";
    flash.style.background = "radial-gradient(closest-side,rgba(255,255,255,.75),rgba(255,255,255,.22) 45%,rgba(255,255,255,0))";
    hide(flash);
    return function (t) {
      var l = bigLife(L, b, t); if (!l) { hide(box); hide(flash); return ""; }
      var p = clamp(l.t / SLAM), s = 2.3 - 1.3 * p * p, a = l.t - SLAM;
      var rec = a > 0 ? Math.exp(-a * 16) * Math.sin(a * 52) : 0;
      var shake = a > 0 && a < .3 ? Math.sin(a * 96) * (1 - a / .3) * 11 * U : 0;
      var o = l.o, sx = s * (1 + rec * .05), sy = s * (1 - rec * .08);
      show(box, r3(o));
      box.style.transform = "translate(" + r3(shake) + "px," + r3((1 - l.q) * -24 * U) + "px) scale(" + r3(sx) + "," + r3(sy) + ")";
      var fo = a > 0 ? Math.exp(-a * 9) * .9 * l.q : 0;
      if (fo > .01) { show(flash, r3(fo)); flash.style.transform = "scale(" + r3(.7 + (1 - Math.exp(-a * 9)) * .6) + ")"; } else hide(flash);
      G.shadeO = Math.max(G.shadeO, o);
      return r3(o) + ":" + r3(sx) + ":" + r3(sy) + ":" + r3(shake) + ":" + r3(fo);
    };
  }
  if (L === "gold") {
    var rule = el("div", "g-rule"), sr = span.getBoundingClientRect(), rw = Math.min(D.W * .7, sr.width * .8);
    rule.style.width = r3(rw) + "px"; rule.style.left = r3(D.W / 2 - rw / 2) + "px"; rule.style.top = r3(top + sr.height + 14 * U) + "px";
    hide(rule);
    return function (t) {
      var l = bigLife(L, b, t); if (!l) { hide(box); hide(rule); return ""; }
      var p = E.out(l.p), o = l.o, sheen = E.inOut(clamp((l.t - .1) / .8));
      show(box, r3(o));
      box.style.transform = "translateY(" + r3((1 - p) * 34 * U + (1 - l.q) * -18 * U) + "px) scale(" + r3(1.07 - .07 * p) + ")";
      box.style.letterSpacing = r3(.1 * (1 - p) + .01) + "em";
      span.style.backgroundPosition = r3(118 - sheen * 136) + "% 0,0 0";
      var rp = E.out(clamp((l.t - .25) / .5));
      show(rule, r3(rp * l.q)); rule.style.transform = "scaleX(" + r3(rp) + ")";
      G.shadeO = Math.max(G.shadeO, o);
      return r3(o) + ":" + r3(p) + ":" + r3(sheen) + ":" + r3(rp);
    };
  }
  return function (t) {
    var l = bigLife(L, b, t); if (!l) { hide(box); return ""; }
    var p = E.out(l.p), o = l.o, s = 1.24 - .24 * p;
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - l.q) * -26 * U) + "px) scale(" + r3(s) + ")";
    box.style.letterSpacing = r3(.07 * (1 - p) - .01) + "em";
    G.shadeO = Math.max(G.shadeO, o);
    return r3(o) + ":" + r3(s);
  };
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
      thin = fitLines(line, inner, 2, D.W * .88, D.W * .04, D.W * .032);
      rows = Math.max(1, Math.round(inner.getBoundingClientRect().height / (thin * 1.2)));
    }
  }
  var lead2 = (rows - 1) * thin * 1.2;
  var thinCap = thin * I.cap, gap = thin ? Math.max(10 * U, thin * .55) : 0, floor = D.H * .03;
  var above = thin ? thinCap + gap + lead2 : 0;
  // The head covers the giant word's lower third: its capitals start two thirds of their height above the head's top,
  // as big as the room above the head allows (the thin line over them), never too small to read.
  var room = g.top - floor - above;
  var size = fit(box, D.W * .94, Math.min(D.W * .46, Math.max(D.W * .14, room / (A.cap * 2 / 3))), D.W * .11, span);
  var capH = size * A.cap;
  var letters = Math.max(floor + above, g.top - capH * 2 / 3);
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

/* halo: the hook rises word by word (above the head when there's room, else on the chest) */
function haloTitle(b) {
  var P = pal(b);
  var e = el("div", "h-title"); vars(e, P);
  el("div", "scrim", e);
  var inner = el("div", "", e); words(inner, b.text, b.accent);
  e.style.width = (D.W * .88) + "px";
  fitLines(e, inner, 2, D.W, 100 * U, 52 * U);
  place(e, "top");
  var ws = [].slice.call(inner.querySelectorAll(".w"));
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
/* halo: a glass chip with an icon */
function chip(b) {
  var P = pal(b);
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
  var P = pal(b), studio = D.look === "studio";
  var e = el("div", studio ? "s-card sglass" : "h-card glass"); vars(e, P);
  if (b.value) el("div", "badge", e).textContent = b.value;
  else if (b.icon) el("div", "ic", e).innerHTML = icon(b.icon);
  var tx = el("div", "tx", e); words(tx, b.text, b.accent);
  tx.style.maxWidth = (D.W * .6) + "px";
  fitLines(e, tx, 2, D.W * .88, (studio ? 62 : 60) * U, 38 * U);
  var pos = place(e, b.slot === "chest" ? "chest" : b.slot);
  var dir = b.slot === "left" ? -1 : b.slot === "right" ? 1 : 0;
  e.style.transformOrigin = dir < 0 ? "0% 50%" : dir > 0 ? "100% 50%" : "50% 50%";
  var sp = burst(pos, studio ? "#F6D27E" : P.a, b.id);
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
  var P = pal(b), studio = D.look === "studio";
  var e = el("div", studio ? "s-num sglass" : "h-num glass"); vars(e, P);
  var v = el("div", "v", e); v.textContent = b.value;
  if (b.text) el("div", "l", e).textContent = b.text;
  fit(e, D.W * .84, (studio ? 220 : 180) * U, 90 * U);
  v.style.minWidth = r3(v.getBoundingClientRect().width) + "px";
  var pos = place(e, "chest"), sp = burst(pos, studio ? "#F6D27E" : P.a, b.id), count = counter(v, b, .75);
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
  var P = pal(b), studio = D.look === "studio";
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
      r.row.style.opacity = r3(.34 + .66 * pe); r.row.style.transform = "translateX(" + r3(dir * 14 * U * (1 - pe)) + "px)";
      if (r.ck) r.ck.style.transform = "scale(" + r3(c > 0 ? E.back(c) : 0) + ")";
      if (r.draw) r.draw(c);
      k += "," + r3(p) + "," + r3(c);
    });
    return k;
  };
}
/* studio: a gold heading above the head (on the chest when the head leaves no room) */
function goldHeading(b) {
  var box = el("div", "s-head"), span = el("span", "", box); span.textContent = b.text.toUpperCase();
  var front = b.slot === "chest";
  if (front) { el("div", "scrim", box); chestHeading(box, span, D.W * .13); }
  else {
    var bd = band(), room = bd.bottom - bd.top;
    var f = fitHeading(box, span, D.W * .9, Math.min(D.W * .17, Math.max(D.W * .11, room * 1.3)), D.W * .06, room);
    var h = span.getBoundingClientRect().height;
    box.style.top = r3(Math.max(D.H * .035, bd.bottom - h + (f.lines === 1 ? f.px * .22 : f.px * .06))) + "px";
  }
  return function (t) {
    var l = life(t, b.start, b.end, .55, .32); if (!l) { hide(box); return ""; }
    var p = E.out(l.p), o = p * l.q;
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - p) * 26 * U + (1 - l.q) * -18 * U) + "px) scale(" + r3(1.1 - .1 * p) + ")";
    box.style.letterSpacing = r3(.12 * (1 - p)) + "em";
    return r3(o) + ":" + r3(p);
  };
}
/* explainer: marker writing with a highlighter swipe (on a paper strip when it comes in front of the person) */
function markerWord(b, big) {
  var P = pal(b), front = b.slot === "chest";
  var box = el("div", big ? "x-big" : "x-head"), holder = front ? el("span", "x-strip", box) : box;
  if (front) { holder.style.display = "inline-block"; }
  var inn = el("span", "in", holder), mk = el("span", "mk", inn), tx = el("span", "tx", inn);
  mk.style.background = P.hl; tx.textContent = b.text;
  if (front) chestHeading(box, holder, D.W * .11);
  else {
    var bd = band(), room = bd.bottom - bd.top;
    var maxPx = big ? Math.min(D.W * .2, Math.max(D.W * .13, room * 1.1)) : Math.min(D.W * .135, Math.max(D.W * .1, room * 1.15));
    var f = fitHeading(box, tx, D.W * .9, maxPx, D.W * .055, room);
    var h = inn.getBoundingClientRect().height;
    box.style.top = r3(Math.max(D.H * .04, bd.bottom - h + (f.lines === 1 ? f.px * .18 : 0))) + "px";
  }
  var rot = (rnd(b.id + 3) - .5) * 4;
  return function (t) {
    var l = life(t, b.start, b.end, .75, .3); if (!l) { hide(box); return ""; }
    var w = E.inOut(clamp(l.t / .5)), m = E.out(clamp((l.t - .32) / .35)), s = front ? E.backS(clamp(l.t / .3)) : 1;
    show(box, r3(front ? clamp(l.t / .12) * l.q : l.q));
    tx.style.clipPath = "inset(-30% " + r3((1 - w) * 100) + "% -30% -6%)";
    mk.style.transform = "scaleX(" + r3(m) + ")";
    box.style.transform = "rotate(" + r3(rot) + "deg) translateY(" + r3((1 - l.q) * -14 * U) + "px) scale(" + r3(.85 + .15 * s) + ")";
    return r3(w) + ":" + r3(m) + ":" + r3(l.q) + ":" + r3(s);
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
  fitLines(e, tx, 3, D.W * .82, 60 * U, 36 * U);
  var pos = place(e, b.slot);
  var side = b.slot === "left" ? -1 : 1, rot = side * (1.5 + rnd(b.id) * 2.5);
  tp.style.transform = "rotate(" + r3(-rot * 1.6) + "deg)";
  var arrow = b.slot === "left" || b.slot === "right" ? inkArrow(pos, b.slot) : null;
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
  var e = el("div", "x-num on-person"), v = el("div", "v", e), num = el("span", "", v); num.textContent = b.value;
  var svg = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none" }, v);
  var ring = svgEl("path", { d: "M 18 22 C 40 6, 84 8, 94 40 C 102 72, 70 96, 40 92 C 12 88, 2 62, 8 40 C 12 26, 26 14, 52 10", stroke: "#E5483B", "vector-effect": "non-scaling-stroke" }, svg);
  if (b.text) el("div", "l", e).textContent = b.text;
  fit(e, D.W * .8, 190 * U, 90 * U);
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
/* ribbon: bold slabs that slam in from the side. Slabs below the head sit over the lower ribbon (P[1]), so they take
   the upper ribbon's colour or white; a title over the head sits by the upper ribbon, so it takes the lower one's. */
function slabEl(text, color, iconName, value, parent) {
  var e = el("div", "r-slab", parent); e.style.background = color; e.style.setProperty("--c", color);
  if (parent) e.style.fontSize = "1em";
  if (value) el("div", "badge", e).textContent = value;
  else if (iconName) el("div", "ic", e).innerHTML = icon(iconName);
  var tx = el("div", "tx", e); tx.textContent = text;
  return { e: e, tx: tx };
}
function slab(b, card) {
  var P = pal(b), col = b.tone % 2 ? "#FFFFFF" : P[0];
  var s = slabEl(b.text, col, b.icon, b.value);
  if (card) { s.tx.style.maxWidth = (D.W * .66) + "px"; s.tx.style.whiteSpace = "normal"; fitLines(s.e, s.tx, 2, D.W * .9, 68 * U, 38 * U); }
  else fit(s.e, D.W * .9, 76 * U, 40 * U);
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
  var P = pal(b), ws = b.text.toUpperCase().split(/\s+/).filter(Boolean);
  var lines = [], per = ws.length <= 3 ? 1 : ws.length <= 6 ? 2 : 3, n = Math.ceil(ws.length / per);
  for (var i = 0; i < ws.length; i += n) lines.push(ws.slice(i, i + n).join(" "));
  var wrap = el("div", "r-stack");
  var slabs = lines.map(function (ln, i) { return slabEl(ln, i % 2 ? "#FFFFFF" : P[0], null, null, wrap).e; });
  wrap.style.width = (D.W * .92) + "px";
  slabs.forEach(function (s) { s.style.position = "relative"; });
  fit(wrap, D.W * .92, 92 * U, 44 * U, slabs.reduce(function (a, c) { return c.getBoundingClientRect().width > a.getBoundingClientRect().width ? c : a; }));
  var pos = place(wrap, "top");
  if (pos.y + pos.h <= G.head.top) slabs.forEach(function (s, i) { if (!(i % 2)) { s.style.background = P[1]; s.style.setProperty("--c", P[1]); } });
  var fs = slabs.map(function (s, i) { return slamFrames(b, s, i % 2 ? 1 : -1, 1, i * .12); });
  return function (t) { var l = life(t, b.start, b.end, 1, .2); if (!l) { hide(wrap); fs.forEach(function (f) { f(-1); }); return ""; } show(wrap, 1); return fs.map(function (f) { return f(t); }).join(";"); };
}
function slabNumber(b) {
  var P = pal(b), wrap = el("div", "r-stack");
  var top = slabEl(b.value, P[0], null, null, wrap), lab = b.text ? slabEl(b.text, "#FFFFFF", null, null, wrap) : null;
  top.e.style.position = "relative"; top.e.style.fontSize = "2.4em"; if (lab) lab.e.style.position = "relative";
  fit(wrap, D.W * .88, 76 * U, 34 * U, top.e);
  top.tx.style.minWidth = r3(top.tx.getBoundingClientRect().width) + "px";
  place(wrap, "chest");
  var f1 = slamFrames(b, top.e, -1, 1), f2 = lab ? slamFrames(b, lab.e, 1, 1, .14) : null, count = counter(top.tx, b, .6);
  return function (t) { var l = life(t, b.start, b.end, 1, .2); if (!l) { hide(wrap); f1(-1); if (f2) f2(-1); return ""; } show(wrap, 1); return f1(t) + ";" + (f2 ? f2(t) : "") + ";" + count(l.t); };
}
function slabList(b) {
  var P = pal(b), wrap = el("div", "r-stack l");
  var head = b.text ? slabEl(b.text, "#FFFFFF", null, null, wrap).e : null;
  var rows = (b.items || []).map(function (it, i) { var s = slabEl(it.text, i % 2 ? "#FFFFFF" : P[0], "check", null, wrap).e; s.style.position = "relative"; return { e: s, at: it.at }; });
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
  var P = pal(b), front = b.slot === "chest", box = el("div", big ? "c-big" : "c-head"), inn = el("div", "c-inner", box);
  var cols = [P.a, P.b, P.c, P.d, "#FFFDF3", "#1C1C1C"], letters = [];
  var ws = b.text.toUpperCase().split(/\s+/).filter(Boolean);
  ws.forEach(function (w, wi) {
    var wd = el("span", "rw", inn), chars = Array.from(w);
    for (var i = 0; i < chars.length; i++) {
      var k = letters.length, seed = b.id * 31 + k * 7, s = el("span", "lt", wd);
      s.textContent = chars[i];
      var bg = cols[Math.floor(rnd(seed) * cols.length)], fg = bg === "#FFFDF3" || bg === P.c || bg === "#F4A6B7" || bg === "#E9B44C" ? "#1C1C1C" : "#FFFDF3";
      s.style.background = bg; s.style.color = fg;
      var f = CUTFONTS[Math.floor(rnd(seed + 1) * CUTFONTS.length)]; s.style.fontFamily = f + ",'Noto Sans Devanagari'"; if (f.indexOf("Poppins") >= 0) s.style.fontWeight = 900;
      s.style.fontSize = r3(.84 + rnd(seed + 3) * .3) + "em";
      letters.push({ e: s, rot: (rnd(seed + 2) - .5) * 14 });
    }
    if (wi < ws.length - 1) inn.appendChild(document.createTextNode(" "));
  });
  if (front) chestHeading(box, inn, D.W * .12);
  else {
    var bd = band(), room = bd.bottom - bd.top;
    var maxPx = big ? Math.min(D.W * .19, Math.max(D.W * .12, room * 1.05)) : Math.min(D.W * .13, Math.max(D.W * .095, room * 1.1));
    var f = fitHeading(box, inn, D.W * .92, maxPx, D.W * .05, room);
    var h = inn.getBoundingClientRect().height;
    box.style.top = r3(Math.max(D.H * .04, bd.bottom - h + (f.lines === 1 ? f.px * .18 : 0))) + "px";
  }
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
  var P = pal(b), cols = [P.a, P.b, P.d];
  var wrap = el("div", "c-wrap"), sh = el("div", "c-shade", wrap), e = el("div", "c-label", wrap);
  wrap.style.width = D.W + "px";
  var poly = torn(b.id * 13 + 5); e.style.clipPath = poly; sh.style.clipPath = poly;
  var ac = cols[b.tone % cols.length];
  if (b.value) { var bd = el("div", "badge", e); bd.textContent = b.value; bd.style.background = ac; }
  else if (b.icon) { var ic = el("div", "ic", e); ic.innerHTML = icon(b.icon); ic.style.background = ac; }
  var tx = el("div", "tx", e); words(tx, b.text, b.accent); tx.style.maxWidth = (D.W * .52) + "px";
  [].slice.call(tx.querySelectorAll(".hl")).forEach(function (h) { h.style.color = ac; });
  fitLines(e, tx, 2, D.W * .86, 58 * U, 34 * U);
  var r = e.getBoundingClientRect();
  wrap.style.width = r3(r.width) + "px"; wrap.style.height = r3(r.height) + "px";
  sh.style.left = r3(10 * U) + "px"; sh.style.top = r3(13 * U) + "px"; sh.style.width = r3(r.width) + "px"; sh.style.height = r3(r.height) + "px";
  var tp = el("div", "c-tape", wrap); tp.style.fontSize = (48 * U) + "px"; tp.style.left = r3(-18 * U) + "px"; tp.style.top = r3(-12 * U) + "px"; tp.style.transform = "rotate(-28deg)";
  place(wrap, b.slot);
  var side = b.slot === "left" ? -1 : 1, rot = side * (2 + rnd(b.id) * 2.5);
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
  var P = pal(b), wrap = el("div", "c-wrap");
  wrap.style.display = "flex"; wrap.style.flexDirection = "column"; wrap.style.alignItems = "center";
  var bdg = el("div", "c-badge", wrap), v = el("div", "v", bdg); v.textContent = b.value;
  bdg.style.position = "relative"; bdg.style.background = P.a; bdg.style.clipPath = starburst(18, 45.5);
  var strip = b.text ? el("div", "c-strip", wrap) : null; if (strip) { strip.textContent = b.text; strip.style.position = "relative"; strip.style.marginTop = (-18 * U) + "px"; strip.style.transform = "rotate(-3deg)"; }
  var Z = zone(), d = Math.min(D.W * .4, 360 * U, Math.max(170 * U, (Z.bottom - Z.top) * .94 - (strip ? 52 * U : 0)));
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
  var P = pal(b), e = el("div", "c-list");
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

/* ---------- sets (one still per colour) ---------- */
function buildSet() {
  if (D.look === "poster") return poSet();
  if (D.look === "archive") return arSet();
  var v = (D.variant || 0) % 4, P = palOf(v), g = G.head;
  if (D.look === "notebook") return nbSet();
  if (D.look === "studio") {
    el("div", "sbg").style.background = "radial-gradient(ellipse 95% 58% at 50% 36%," + P.set[0] + " 0%," + P.set[1] + " 38%," + P.set[2] + " 72%," + P.set[3] + " 100%)";
    var spots = v % 2 ? [[.02, .3], [.4, .22], [.66, .32]] : [[-.05, .32], [.42, .26], [.7, .3]];
    spots.forEach(function (s, k) { var e = el("div", "beam"); e.style.left = (s[0] * D.W) + "px"; e.style.width = (s[1] * D.W) + "px"; e.style.background = "linear-gradient(90deg,rgba(" + P.beam + ",0),rgba(" + P.beam + ",.085),rgba(" + P.beam + ",0))"; e.style.transform = "rotate(" + ((v % 2 ? -1 : 1) * (15 + k * 2)) + "deg)"; });
    // A soft light behind the head so the person stands off the set.
    el("div", "spot").style.background = "radial-gradient(ellipse " + r3(g.w * 1.3) + "px " + r3(g.w * 1.5) + "px at " + r3(g.x) + "px " + r3(g.y + g.w * .2) + "px,rgba(" + P.beam + ",.2),rgba(" + P.beam + ",0) 70%)";
    el("div", "floor").style.background = "radial-gradient(ellipse 58% 72% at 50% 100%,rgba(" + P.floor + ",.24),rgba(" + P.floor + ",0) 70%)";
    for (var k = 0; k < 7; k++) {
      var bk = el("div", "bokeh"), r = (18 + rnd(v * 17 + k) * 46) * U;
      bk.style.width = bk.style.height = r3(2 * r) + "px";
      bk.style.left = r3(rnd(v * 31 + k * 3) * D.W - r) + "px"; bk.style.top = r3((.06 + rnd(v * 13 + k * 5) * .5) * D.H - r) + "px";
      bk.style.background = "radial-gradient(circle,rgba(255,226,170,.32),rgba(255,226,170,.08) 60%,rgba(255,226,170,0) 72%)";
    }
    var orb = el("div", "orb"), O = D.W * .34; orb.style.width = orb.style.height = (2 * O) + "px";
    orb.style.background = "radial-gradient(circle,rgba(255,220,140,.95) 0%,rgba(245,178,70,.55) 30%,rgba(245,178,70,0) 70%)";
    orb.style.left = ((v % 2 ? .2 : .8) * D.W - O) + "px"; orb.style.top = (D.H * (v % 2 ? .22 : .18) - O) + "px"; orb.style.opacity = .8; orb.style.filter = "blur(" + r3(16 * U) + "px)";
    el("div", "vig").style.background = "radial-gradient(ellipse 80% 72% at 50% 44%,rgba(0,0,0,0) 52%,rgba(0,0,0,.62) 100%)";
    return;
  }
  if (D.look === "explainer") {
    el("div", "x-paper").style.background = P.paper;
    el("div", "x-grid").style.backgroundSize = r3(64 * U) + "px " + r3(64 * U) + "px";
    var svg = svgEl("svg", { width: D.W, height: D.H, "class": "x-doodle" }); root.appendChild(svg); svg.style.left = "0"; svg.style.top = "0";
    var shapes = ["M0 30 L12 0 L24 30 L0 12 L24 12 Z", "M0 12 C 8 0, 16 24, 24 12 S 40 0, 48 12", "M12 0 A 12 12 0 1 0 12.01 0", "M0 20 L30 20 M22 12 L30 20 L22 28", "M12 0 V24 M0 12 H24", "M0 0 L24 24 M24 0 L0 24"];
    var spots2 = [[.07, .08], [.86, .1], [.08, .9], [.88, .88], [.06, .5], [.9, .52]];
    spots2.forEach(function (s, k) {
      var d = shapes[(k + v * 2) % shapes.length], sc = (2.4 + rnd(v * 9 + k) * 1.4) * U;
      svgEl("path", { d: d, transform: "translate(" + r3(s[0] * D.W) + " " + r3(s[1] * D.H) + ") scale(" + r3(sc) + ") rotate(" + r3((rnd(v + k) - .5) * 40) + ")", "stroke-width": r3(5 / sc) }, svg);
    });
    el("div", "x-vig");
    return;
  }
  if (D.look === "collage") {
    el("div", "c-paper").style.background = "radial-gradient(ellipse 85% 70% at 50% 40%," + P.paper + " 0%," + P.paper + " 55%,rgba(120,90,50,.35) 100%)," + P.paper;
    var rays = el("div", "c-rays");
    rays.style.background = "repeating-conic-gradient(from " + (v * 9) + "deg at " + r3(g.x) + "px " + r3(g.y) + "px," + P.c + "33 0deg 7deg,transparent 7deg 14deg)";
    rays.style.webkitMaskImage = "radial-gradient(circle at " + r3(g.x) + "px " + r3(g.y) + "px,#000 0%,#000 35%,transparent 72%)";
    var dots = el("div", "c-dots");
    dots.style.background = "radial-gradient(circle," + P.d + "38 28%,transparent 31%)"; dots.style.backgroundSize = r3(24 * U) + "px " + r3(24 * U) + "px";
    dots.style.webkitMaskImage = "radial-gradient(circle at " + (v % 2 ? "80% 78%" : "18% 80%") + ",#000 0%,#000 18%,transparent 34%)";
    var scraps = [[-.08, .02, .5, .1, -8], [.62, .06, .5, .09, 7], [-.1, .72, .42, .12, 6], [.66, .8, .5, .1, -9], [.78, .34, .3, .06, 80]];
    var colors = [P.a, P.b, P.c, P.d, "#FFFDF3"];
    scraps.forEach(function (s, k) {
      var e = el("div", ""), seed = v * 50 + k * 7;
      e.style.left = r3(s[0] * D.W) + "px"; e.style.top = r3(s[1] * D.H) + "px"; e.style.width = r3(s[2] * D.W) + "px"; e.style.height = r3(s[3] * D.H) + "px";
      e.style.background = colors[(k + v) % colors.length];
      if (k === 1 || k === 3) e.style.backgroundImage = "repeating-linear-gradient(45deg,rgba(255,255,255,.22) 0,rgba(255,255,255,.22) " + r3(12 * U) + "px,transparent " + r3(12 * U) + "px,transparent " + r3(24 * U) + "px)";
      e.style.clipPath = torn(seed); e.style.transform = "rotate(" + s[4] + "deg)";
    });
    var st = el("div", ""), sd = 150 * U; st.style.width = st.style.height = r3(sd) + "px"; st.style.left = r3((v % 2 ? .1 : .76) * D.W) + "px"; st.style.top = r3(D.H * .62) + "px";
    st.style.border = r3(6 * U) + "px solid " + P.a + "AA"; st.style.borderRadius = "50%"; st.style.transform = "rotate(-12deg)";
    var inner = el("div", "", st); inner.style.position = "absolute"; inner.style.inset = r3(14 * U) + "px"; inner.style.border = r3(3 * U) + "px dashed " + P.a + "AA"; inner.style.borderRadius = "50%";
    return;
  }
}

/* ---------- loops (one seamless cycle per section) ---------- */
function buildLoop() {
  var v = (D.variant || 0) % 4, g = G.head, L = D.loopSeconds || 4;
  if (D.look === "halo") {
    var P = PAL.halo[v], R = Math.max(D.W * .2, Math.min(D.W * .36, g.w * .95)), Gr = R * 1.9;
    if (D.part === "glow") {
      // The soft glow and the bloom around the ring: a still of their own under the loop, drawn once per section.
      var glow = el("div", "glow"); glow.style.width = glow.style.height = (2 * Gr) + "px"; glow.style.left = (g.x - Gr) + "px"; glow.style.top = (g.y - Gr) + "px";
      glow.style.background = "radial-gradient(circle,rgba(" + P.glow + ",.5) 0%,rgba(" + P.glow + ",.2) 42%,rgba(" + P.glow + ",0) 70%)";
      // The wide bloom is a gradient ring (cheap to draw); only a tight glow uses a blurred shadow.
      var B = R + 110 * U, bloom = el("div", "glow"); bloom.style.width = bloom.style.height = (2 * B) + "px"; bloom.style.left = (g.x - B) + "px"; bloom.style.top = (g.y - B) + "px";
      bloom.style.background = "radial-gradient(circle closest-side,rgba(" + P.glow + ",0) " + r3((R - 70 * U) / B * 100) + "%,rgba(" + P.glow + ",.5) " + r3(R / B * 100) + "%,rgba(" + P.glow + ",.16) " + r3((R + 50 * U) / B * 100) + "%,rgba(" + P.glow + ",0) 100%)";
      return;
    }
    var orbit = el("div", "orbit"), OR = R + 46 * U; orbit.style.width = orbit.style.height = (2 * OR) + "px"; orbit.style.left = (g.x - OR) + "px"; orbit.style.top = (g.y - OR) + "px";
    orbit.style.border = r3(2.5 * U) + "px dashed rgba(" + P.g + ",.55)";
    var ring = el("div", "ring"); ring.style.width = ring.style.height = (2 * R) + "px"; ring.style.left = (g.x - R) + "px"; ring.style.top = (g.y - R) + "px";
    ring.style.border = r3(11 * U) + "px solid " + P.ring; ring.style.boxShadow = "0 0 " + r3(18 * U) + "px " + r3(5 * U) + "px rgba(" + P.g + ",.95),inset 0 0 " + r3(20 * U) + "px " + r3(5 * U) + "px rgba(" + P.g + ",.72)";
    var arc = el("div", "arc"); arc.style.width = arc.style.height = (2 * R + 6) + "px"; arc.style.left = (g.x - R - 3) + "px"; arc.style.top = (g.y - R - 3) + "px";
    var dots = [];
    for (var k = 0; k < 4; k++) {
      var d = el("div", "dot"), ds = (9 + k * 3) * U;
      d.style.width = d.style.height = r3(ds) + "px"; d.style.background = "#fff"; d.style.boxShadow = "0 0 " + r3(12 * U) + "px " + r3(4 * U) + "px rgba(" + P.g + ",.9)";
      dots.push({ e: d, s: ds, r: OR + (k % 2 ? -1 : 1) * 4 * U, turns: k % 2 ? -1 : 1, phase: k / 4 });
    }
    items.push(function (t) {
      var c = t / L, s = 1 + .014 * Math.sin(c * Math.PI * 2);
      ring.style.transform = "scale(" + r3(s) + ")";
      arc.style.transform = "scale(" + r3(s) + ") rotate(" + r3((c * 360) % 360) + "deg)";
      orbit.style.transform = "rotate(" + r3((-c * 90) % 360) + "deg)";
      dots.forEach(function (o) { var a = (o.phase + c * o.turns) * Math.PI * 2; o.e.style.left = r3(g.x + Math.cos(a) * o.r - o.s / 2) + "px"; o.e.style.top = r3(g.y + Math.sin(a) * o.r - o.s / 2) + "px"; });
      return r3(t);
    });
    return;
  }
  if (D.look === "ribbon") {
    var P2 = PAL.ribbon[v], text = (D.loopText || "WATCH THIS").toUpperCase();
    var bands = [{ y: g.y - g.w * .1, rot: -11, h: .085, c: P2[0], fg: "#0B0B0B", dir: -1 }, { y: g.chin + D.H * .1, rot: 8, h: .07, c: P2[1], fg: "#0B0B0B", dir: 1 }];
    var parts = bands.map(function (B) {
      var band = el("div", "r-band"), hpx = B.h * D.H;
      band.style.height = r3(hpx) + "px"; band.style.top = r3(B.y - hpx / 2) + "px"; band.style.background = B.c; band.style.transform = "rotate(" + B.rot + "deg)";
      var track = el("div", "r-track", band);
      var unit = el("div", "r-unit", track); unit.style.fontSize = r3(hpx * .58) + "px"; unit.style.color = B.fg; unit.textContent = text; var star = document.createElement("i"); star.textContent = "★"; unit.appendChild(star);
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
  if (D.part === "loop" || D.part === "glow") return buildLoop();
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
  ["Permanent Marker", "PermanentMarker-Regular.ttf", 400],
  ["Archivo Black", "ArchivoBlack-Regular.ttf", 400],
  ["Titan One", "TitanOne-Regular.ttf", 400],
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
  depth: ["Anton"],
  slam: ["Anton"],
  gold: ["Anton"],
  halo: ["Anton", "Poppins"],
  studio: ["Anton", "Poppins"],
  explainer: ["Permanent Marker", "Poppins"],
  ribbon: ["Archivo Black"],
  collage: ["Archivo Black", "Titan One", "Anton", "Bebas Neue", "Poppins"],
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

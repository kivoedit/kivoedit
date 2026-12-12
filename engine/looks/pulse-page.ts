/**
 * Pulse's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use its
 * helpers: el, life, fit, place, zone, metrics, counter...). Pure: no Node imports.
 *
 *  big     the marquee behind the head: the phrase's word repeated across the frame, solid and outlined in turn, glowing
 *          electric blue; it blur-zooms in, steps along with each word said, flares on the hero word, blur-zooms out
 *  say     captions on every word, low: white words coming in as they're said, the key word in a blue box in italic serif
 *  chip    a small live pill top left: a pulsing blue dot, the words typing in
 *  search  a search bar typing the words as they're said, a caret, the bar lighting as it's sent
 *  number  a glowing counter counting up, its label under it, a ring pulsing out as it lands
 *  chart   a pulse trace: a heartbeat line climbing beat by beat to the value, counting with it
 *  stack   numbered rows lighting up one by one as they're said
 *  crowd   a crowd of figures, one lighting electric blue, rings pulsing out of it
 *  toggle  a switch flipping on as its word is said, the track filling blue
 *  click   a glowing button, a cursor gliding in and clicking it, a ring rippling out
 *  scene   a full-screen night scene coming in with a blur-zoom: a small line, a glowing headline (or a number counting
 *          up), a line in a blue box (or the call to action's button, clicked)
 *
 * Every frame is computed from t (no clocks); what holds still returns the same key, so the capture reuses the frame.
 * The marquee's glowing words are painted once into a layer that only moves (will-change), not redrawn every frame.
 */

import { CHART_DRAW, CROWD_LIGHT } from "../design";

export const PULSE_CSS = String.raw`
/* Pulse */
.pu-mq{left:0;width:100%;font-family:'Archivo Black','Noto Sans Devanagari';font-weight:400;text-transform:uppercase;line-height:1;white-space:nowrap}
.pu-tilt{position:absolute;left:0;top:0;width:100%;height:100%}
.pu-track{position:absolute;left:0;top:0;height:100%;display:flex;align-items:center;will-change:transform}
.pu-s{color:#3D72FF;text-shadow:0 0 .03em rgba(150,185,255,.95),0 0 .12em rgba(47,107,255,.8),0 0 .34em rgba(47,107,255,.45)}
.pu-o{color:transparent;-webkit-text-stroke:.024em #6A95FF;filter:drop-shadow(0 0 .04em rgba(47,107,255,.95)) drop-shadow(0 0 .14em rgba(47,107,255,.5))}
.pu-d{display:block;flex:none;width:.15em;height:.15em;margin:0 .34em;background:#6A95FF;transform:rotate(45deg);box-shadow:0 0 .1em rgba(47,107,255,.95)}
.pu-hot .pu-s{color:#A9C4FF;text-shadow:0 0 .04em #FFFFFF,0 0 .16em rgba(90,145,255,1),0 0 .45em rgba(47,107,255,.75)}
.pu-hot .pu-o{-webkit-text-stroke-color:#D6E3FF}
.pu-hot .pu-d{background:#D6E3FF}
.pu-say{text-align:center;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:700;line-height:1.25;white-space:nowrap}
.pu-line{display:inline-block;letter-spacing:-.01em;text-shadow:0 2px 3px rgba(0,0,0,.55),0 3px 18px rgba(0,0,0,.45)}
.pu-say .w{position:relative}
.pu-key{padding:0 .2em;margin:0 .04em}
.pu-kbg{position:absolute;left:0;top:.1em;bottom:.02em;width:100%;border-radius:.14em;background:linear-gradient(180deg,#4F82FF 0%,#2F62F5 55%,#2450DD 100%);box-shadow:0 0 .32em rgba(47,107,255,.7),inset 0 1px 0 rgba(255,255,255,.4)}
.pu-kt{position:relative;display:inline-block;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;font-size:1.14em;letter-spacing:0;text-shadow:none}
.pu-glass{background:linear-gradient(180deg,rgba(26,34,66,.86),rgba(8,12,30,.9));border:1px solid rgba(120,160,255,.36);box-shadow:0 .4em 1.2em rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.14)}
.pu-pill{display:flex;align-items:center;gap:.5em;padding:.38em .9em .38em .42em;border-radius:2em;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.15}
.pu-dot{position:relative;flex:none;width:1.3em;height:1.3em;border-radius:50%;background:radial-gradient(circle at 40% 35%,#8FB0FF 0%,#2F6BFF 55%,#1C46D6 100%);box-shadow:0 0 .5em rgba(47,107,255,.85)}
.pu-dot svg{position:absolute;left:22%;top:22%;width:56%;height:56%;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.pu-ring{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:50%;border:2px solid #7FA4FF}
.pu-pv{font-family:'Archivo Black','Noto Sans Devanagari';font-weight:400;color:#8FB0FF;letter-spacing:.01em}
.pu-search{display:flex;align-items:center;gap:.55em;padding:.42em .6em .42em .42em;border-radius:2em;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:500;white-space:nowrap;line-height:1.2}
.pu-sf{flex:1;overflow:hidden;white-space:nowrap}
.pu-caret{display:inline-block;width:.08em;height:1.05em;margin-left:.06em;vertical-align:-.16em;background:#8FB0FF;border-radius:.04em}
.pu-go{flex:none;display:flex;align-items:center;justify-content:center;width:1.5em;height:1.5em;border-radius:50%;background:rgba(255,255,255,.1);color:#fff}
.pu-go svg{width:58%;height:58%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.pu-num{display:flex;flex-direction:column;align-items:center;color:#fff;text-align:center}
.pu-big{font-family:'Archivo Black','Noto Sans Devanagari';font-weight:400;line-height:1;white-space:nowrap;color:#EEF3FF;text-shadow:0 0 .03em rgba(200,220,255,.9),0 0 .12em rgba(47,107,255,.9),0 0 .3em rgba(47,107,255,.5)}
.pu-lab{font-family:'Poppins','Noto Sans Devanagari';font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#B4CBFF;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 12px rgba(0,0,0,.5)}
.pu-lab>span{display:inline-block;padding-left:.16em}
.pu-pulse{position:absolute;border-radius:50%;border:2px solid #6F9BFF;pointer-events:none}
.pu-card{padding:.7em .85em .6em;border-radius:.8em;color:#fff;font-family:'Poppins','Noto Sans Devanagari'}
.pu-card .row{display:flex;align-items:flex-end;justify-content:space-between;gap:.6em;margin-bottom:.4em}
.pu-card .lab{font-weight:600;font-size:.8em;letter-spacing:.16em;text-transform:uppercase;color:#B4CBFF;line-height:1.25;padding-bottom:.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pu-card .val{font-family:'Archivo Black','Noto Sans Devanagari';font-size:2.1em;line-height:1;white-space:nowrap;color:#EEF3FF;text-shadow:0 0 .1em rgba(47,107,255,.9)}
.pu-plot{position:relative;border-radius:.4em;background-image:linear-gradient(rgba(110,150,255,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(110,150,255,.09) 1px,transparent 1px);background-size:1.6em 1.6em}
.pu-stack{display:flex;flex-direction:column;gap:.38em;color:#fff;font-family:'Poppins','Noto Sans Devanagari'}
.pu-stack .t{align-self:flex-start;font-weight:700;font-size:.62em;letter-spacing:.2em;text-transform:uppercase;color:#fff;padding:.32em .7em .3em .9em;margin:0 0 .1em;border-radius:.4em;white-space:nowrap;background:linear-gradient(180deg,#4F82FF,#2450DD);box-shadow:0 0 .8em rgba(47,107,255,.6),inset 0 1px 0 rgba(255,255,255,.35)}
.pu-row{display:flex;align-items:center;gap:.6em;padding:.38em .9em .38em .5em;border-radius:.6em;font-weight:600;white-space:nowrap;line-height:1.15}
.pu-row .n{flex:none;min-width:1.9em;font-family:'Archivo Black','Noto Sans Devanagari';color:#5D8CFF;text-align:center;text-shadow:0 0 .3em rgba(47,107,255,.8)}
.pu-crowd{display:flex;flex-direction:column;align-items:center;color:#fff;padding:.7em .9em .8em;border-radius:.8em}
.pu-tog{display:flex;align-items:center;gap:.7em;padding:.45em .5em .45em 1em;border-radius:2em;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;white-space:nowrap;line-height:1.15}
.pu-sw{position:relative;flex:none;width:2.5em;height:1.4em;border-radius:1em;background:rgba(255,255,255,.16);box-shadow:inset 0 1px 3px rgba(0,0,0,.5)}
.pu-fill{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:1em;background:linear-gradient(180deg,#5A8BFF,#2A5BEB);box-shadow:0 0 .6em rgba(47,107,255,.8)}
.pu-knob{position:absolute;top:.15em;left:.15em;width:1.1em;height:1.1em;border-radius:50%;background:radial-gradient(circle at 38% 32%,#FFFFFF,#E4EBFA 70%,#B9C6E2);box-shadow:0 .08em .2em rgba(0,0,0,.45)}
.pu-btn{display:flex;align-items:center;gap:.5em;padding:.55em 1.1em .55em 1.25em;border-radius:2em;color:#fff;font-family:'Poppins','Noto Sans Devanagari';font-weight:700;white-space:nowrap;line-height:1.1;background:linear-gradient(180deg,#5A8BFF 0%,#2F62F5 55%,#2350DC 100%);box-shadow:0 0 .7em rgba(47,107,255,.65),0 .3em .9em rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.45)}
.pu-btn svg{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.pu-round{padding:.55em;border-radius:50%}
.pu-cur{position:absolute;left:0;top:0;pointer-events:none}
.pu-scene{left:0;top:0;overflow:hidden}
.pu-zm{position:absolute;left:0;top:0;width:100%;height:100%}
.pu-back{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}
.pu-back>div,.pu-back>svg{position:absolute;left:0;top:0;width:100%;height:100%}
.pu-back .bg{background:linear-gradient(180deg,#03050E 0%,#060B1F 46%,#0A1230 72%,#040713 100%)}
.pu-stk{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff}
.pu-kick{font-family:'Poppins','Noto Sans Devanagari';font-weight:600;letter-spacing:.3em;text-transform:uppercase;white-space:nowrap;color:#A8C3FF;line-height:1.2}
.pu-kick>span{display:inline-block;padding-left:.3em}
.pu-head{font-family:'Archivo Black','Noto Sans Devanagari';font-weight:400;text-transform:uppercase;line-height:1.02;white-space:nowrap;color:#4A7CFF;text-shadow:0 0 .03em rgba(170,200,255,.95),0 0 .12em rgba(47,107,255,.85),0 0 .34em rgba(47,107,255,.5)}
.pu-tail{display:inline-block;position:relative;padding:0 .24em .04em;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;color:#fff;white-space:nowrap;line-height:1.15}
`;

export const PULSE_JS = String.raw`
/* ---------- Pulse ---------- */
var PU_RGB = "47,107,255", PU_BLUE = "#2F6BFF", PU_CHART = ${CHART_DRAW}, PU_LIGHT_AT = ${CROWD_LIGHT};
var PU_CURSOR = "M0 0L0 23.5L6.2 17.8L10.4 27.4L14.6 25.6L10.5 16.2L18.8 16.2Z";
function puBox(e, x, y, w, h) { e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px"; e.style.width = r3(w) + "px"; e.style.height = r3(h) + "px"; }
function puSvg(parent, w, h) { return svgEl("svg", { width: r3(w), height: r3(h), viewBox: "0 0 " + r3(w) + " " + r3(h) }, parent); }
function puDraw(p, len, d) { p.setAttribute("stroke-dasharray", r3(len) + " " + r3(len + 2)); p.setAttribute("stroke-dashoffset", r3(len * (1 - d))); }
/* Blur-zoom: in from big and soft (k 0..1), out growing and soft again (x 0..1). */
function puZoom(e, k, x, from, blur) {
  var s = (1 + (from - 1) * (1 - k)) * (1 + .14 * x), b = Math.max((1 - k) * blur, x * blur * .8);
  e.style.transform = "scale(" + r3(s) + ")";
  e.style.filter = b > .35 ? "blur(" + r3(b) + "px)" : "none";
  return r3(s) + ":" + r3(b);
}

function pulse(b) {
  switch (b.kind) {
    case "big": return puWord(b);
    case "say": return puSay(b);
    case "chip": return puChip(b);
    case "search": return puSearch(b);
    case "number": return puCount(b);
    case "chart": return puChart(b);
    case "stack": return puStack(b);
    case "crowd": return puCrowd(b);
    case "toggle": return puToggle(b);
    case "click": return puClick(b);
    case "scene": return puScene(b);
  }
  return null;
}

/* Where the marquee runs: its letters just above the head, the head over their lower 40%; never higher than 7.5% of
   the frame (the live pill's row is above it), so on a close-up the face covers its middle and it shows either side. */
function puRows() {
  var g = G.head, A = metrics("Archivo Black", 400), size = D.W * .19, capH = size * A.cap;
  return { size: size, capH: capH, top: clamp(g.top - capH * .6, D.H * .075, D.H * .3), A: A };
}

/* The marquee: the word, solid then outlined, glowing, across the frame (tilted on odd sections, running the other way).
   It steps along with each word said and flares on the hero word; between words it holds still. */
function puWord(b) {
  var W = D.W, R = puRows(), A = R.A, size = R.size, v = (b.variant || 0) % 2, dir = v ? 1 : -1;
  var wrap = el("div", "pu-mq");
  wrap.style.fontSize = r3(size) + "px";
  wrap.style.top = r3(R.top - size * capTop(A, 1)) + "px"; wrap.style.height = r3(size) + "px";
  var tilt = el("div", "pu-tilt", wrap);
  if (v) tilt.style.transform = "rotate(-3.5deg)";
  var text = b.text;
  function fill(track) {
    var unit = [];
    for (var k = 0; k < 2; k++) {
      var s = el("span", k ? "pu-o" : "pu-s", track); s.textContent = text; unit.push(s);
      unit.push(el("i", "pu-d", track));
    }
    return unit;
  }
  var base = el("div", "pu-track", tilt), hot = el("div", "pu-track pu-hot", tilt);
  var first = fill(base), uw = 0;
  first.forEach(function (e) { var r = e.getBoundingClientRect(), cs = getComputedStyle(e); uw += r.width + parseFloat(cs.marginLeft) + parseFloat(cs.marginRight); });
  uw = Math.max(uw, W * .3);
  var n = Math.ceil(W * 1.5 / uw) + 2;
  for (var i = 1; i < n; i++) fill(base);
  for (var j = 0; j < n; j++) fill(hot);
  var step = size * .32, off = rnd(b.id + 5) * uw, items = b.items || [], heroAt = null;
  items.forEach(function (it) { if (it.key) heroAt = it.at; });
  return function (t) {
    var l = life(t, b.start, b.end, .34, .2); if (!l) { hide(wrap); return ""; }
    var k = E.out(clamp(l.t / .34)), x = 1 - l.q, o = clamp(l.t / .12) * (1 - x);
    show(wrap, r3(o));
    var z = puZoom(wrap, k, x, 1.24, 18 * U);
    var moved = 0;
    items.forEach(function (it) { moved += E.out(clamp((t - it.at) / .26)); });
    var pos = off + dir * moved * step, shift = ((pos % uw) + uw) % uw;
    var tx = "translate3d(" + r3(shift - uw - W * .25) + "px,0,0)";
    base.style.transform = tx; hot.style.transform = tx;
    var f = heroAt === null ? 0 : clamp((t - heroAt + .02) / .08) * (1 - clamp((t - heroAt - .1) / .5));
    hot.style.opacity = r3(f);
    tilt.style.transform = (v ? "rotate(-3.5deg) " : "") + "scale(" + r3(1 + .03 * f) + ")";
    return r3(o) + ":" + z + ":" + r3(shift) + ":" + r3(f);
  };
}

/* Captions on every word: white words coming in as they're said, the key word in a blue box in italic serif (the box
   wipes in, the word after it). */
function puSay(b) {
  var items = b.items || [], c = D.captions || { top: .655, bottom: .755 }, W = D.W;
  var box = el("div", "pu-say");
  box.style.left = r3(W * .05) + "px"; box.style.width = r3(W * .9) + "px";
  var line = el("div", "pu-line", box), ws = [];
  items.forEach(function (it, i) {
    if (i) line.appendChild(document.createTextNode(" "));
    var w = el("span", it.key ? "w pu-key" : "w", line), bg = null;
    if (it.key) { bg = el("i", "pu-kbg", w); var kt = el("span", "pu-kt", w); kt.textContent = it.text; }
    else w.textContent = it.text;
    ws.push({ e: w, bg: bg, at: it.at });
  });
  fit(box, W * .86, W * .062, W * .04, line);
  var h = box.getBoundingClientRect().height, top = c.top * D.H, room = (c.bottom - c.top) * D.H;
  box.style.top = r3(top + Math.max(0, (room - h) / 2)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .12, .06); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    box.style.transform = "translateY(" + r3((1 - l.q) * -10 * U) + "px)";
    var key = r3(l.q);
    ws.forEach(function (w) {
      var a = E.out(clamp((t - w.at + .05) / .16));
      if (w.bg) {
        var wipe = E.inOut(clamp((t - w.at + .07) / .2));
        w.bg.style.clipPath = "inset(-20% " + r3((1 - wipe) * 100) + "% -20% 0)";
        w.e.style.opacity = r3(clamp(wipe * 3));
        w.e.lastChild.style.opacity = r3(a);
        w.e.lastChild.style.transform = "translateY(" + r3((1 - a) * 8 * U) + "px)";
        key += ":" + r3(wipe) + "," + r3(a);
      } else {
        w.e.style.opacity = r3(a);
        w.e.style.transform = "translateY(" + r3((1 - a) * 12 * U) + "px) scale(" + r3(.92 + .08 * a) + ")";
        key += ":" + r3(a);
      }
    });
    return key;
  };
}

/* A small live pill top left: a blue dot pulsing twice, the words typing in (a number's figure first). Low on the left
   when the marquee runs that high (a close-up). */
function puChip(b) {
  var W = D.W, H = D.H, e = el("div", "pu-pill pu-glass");
  var dot = el("span", "pu-dot", e); if (b.icon) dot.innerHTML = icon(b.icon);
  var ring = el("span", "pu-ring", dot);
  var pv = null; if (b.value) { pv = el("span", "pu-pv", e); pv.textContent = b.value; }
  var tx = el("span", "", e); tx.textContent = b.text;
  fit(e, W * .62, W * .032, W * .022, e);
  e.style.left = r3(W * .05) + "px"; e.style.top = r3(H * .024) + "px";
  var full = b.text, per = Math.min(.045, .9 / Math.max(1, full.length));
  return function (t) {
    var l = life(t, b.start, b.end, .32, .22); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .14) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * -18 * U - (1 - l.q) * 10 * U) + "px)";
    var n = Math.min(full.length, Math.floor(Math.max(0, l.t - .18) / per));
    tx.textContent = full.slice(0, n);
    var pulse = l.t < 2.4 ? ((l.t + .2) % 1.1) / 1.1 : 1;
    ring.style.transform = "scale(" + r3(1 + 1.4 * pulse) + ")"; ring.style.opacity = r3(.9 * (1 - pulse));
    return r3(o) + ":" + r3(p) + ":" + n + ":" + r3(pulse);
  };
}

/* A search bar: the words typed as they're said, a caret blinking after them, the bar lighting up as it's sent. */
function puSearch(b) {
  var W = D.W, items = b.items || [], e = el("div", "pu-search pu-glass");
  var ic = el("span", "pu-dot", e); ic.innerHTML = icon("search");
  var field = el("span", "pu-sf", e), typed = el("span", "", field), caret = el("i", "pu-caret", field);
  var go = el("span", "pu-go", e); go.innerHTML = icon("arrow");
  e.style.width = r3(W * .84) + "px";
  typed.textContent = b.text;
  var px = W * .044;
  e.style.fontSize = r3(px) + "px";
  for (var k = 0; k < 12 && field.scrollWidth > field.clientWidth + 1; k++) { px *= .93; e.style.fontSize = r3(px) + "px"; }
  typed.textContent = "";
  place(e, "chest");
  // Each word's letters typed from when it's said, a space before the next.
  var marks = [], text = "";
  items.forEach(function (it, i) {
    var wtxt = (i ? " " : "") + it.text, span = Math.min(.3, Math.max(.12, ((items[i + 1] ? items[i + 1].at : it.at + .4) - it.at) * .8));
    for (var c = 0; c < wtxt.length; c++) marks.push(it.at + span * c / wtxt.length);
    text += wtxt;
  });
  var sent = (items.length ? items[items.length - 1].at : b.start) + .45;
  return function (t) {
    var l = life(t, b.start, b.end, .34, .24); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .16) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 30 * U - (1 - l.q) * 16 * U) + "px) scale(" + r3(.96 + .04 * p) + ")";
    var n = 0; marks.forEach(function (m) { if (t >= m) n++; });
    typed.textContent = text.slice(0, n);
    var typing = n > 0 && n < text.length && t - marks[Math.max(0, n - 1)] < .4;
    var blink = typing || Math.floor(l.t / .5) % 2 === 0 ? 1 : 0;
    caret.style.opacity = blink;
    var lit = clamp((t - sent) / .12) * (1 - clamp((t - sent - .3) / .5));
    e.style.borderColor = "rgba(120,160,255," + r3(.36 + .6 * lit) + ")";
    e.style.boxShadow = "0 .4em 1.2em rgba(0,0,0,.45),0 0 " + r3(1.2 * lit) + "em rgba(" + PU_RGB + "," + r3(.8 * lit) + ")";
    go.style.background = lit > .02 ? "rgba(" + PU_RGB + "," + r3(.3 + .7 * lit) + ")" : "rgba(255,255,255,.1)";
    return r3(o) + ":" + r3(p) + ":" + n + ":" + blink + ":" + r3(lit);
  };
}

/* A glowing counter on dark glass: the figure counting up, its label under it, a ring pulsing out as it lands. */
function puCount(b) {
  var W = D.W, e = el("div", "pu-num pu-glass"), nb = el("div", "pu-big", e), ns = el("span", "", nb);
  e.style.padding = r3(W * .03) + "px " + r3(W * .07) + "px " + r3(W * .036) + "px"; e.style.borderRadius = r3(W * .045) + "px";
  ns.textContent = b.value || "";
  fit(nb, W * .66, W * .2, W * .1, ns);
  var lb = null;
  if (b.text) { lb = el("div", "pu-lab", e); var ls = el("span", "", lb); ls.textContent = b.text; fit(lb, W * .7, W * .034, W * .024, ls); lb.style.marginTop = r3(W * .012) + "px"; }
  // The card keeps the width of the final figure, so it doesn't grow as it counts.
  e.style.width = r3(e.getBoundingClientRect().width - W * .14) + "px";
  var pos = place(e, "chest");
  var ring = el("div", "pu-pulse"), rr = Math.max(pos.h * .62, 60 * U);
  var cx = pos.x + pos.w / 2, cy = pos.y + pos.h / 2;
  puBox(ring, cx - rr, cy - rr, rr * 2, rr * 2);
  var count = counter(ns, b, .8);
  return function (t) {
    var l = life(t, b.start, b.end, .36, .24); if (!l) { hide(e); hide(ring); return ""; }
    var k = E.out(clamp(l.t / .36)), x = 1 - l.q, o = clamp(l.t / .14) * l.q;
    show(e, r3(o));
    var z = puZoom(e, k, x, 1.3, 14 * U);
    var c = count(l.t - .05), land = clamp((l.t - .85) / .6);
    if (land > 0 && land < 1) { show(ring, r3((1 - land) * .9 * l.q)); ring.style.transform = "scale(" + r3(.7 + 1.3 * E.out(land)) + ")"; } else hide(ring);
    return r3(o) + ":" + z + ":" + c + ":" + r3(land);
  };
}

/* A pulse trace: a heartbeat line on a dark grid, each beat higher (lower for a fall), climbing to the value at the right
   edge as it counts; a dot rides its head and pulses as it lands. */
function puChart(b) {
  var W = D.W, neg = /^\s*[-−]/.test(b.value || ""), card = el("div", "pu-card pu-glass");
  // Sized in em (the plot too), so place() can shrink it to the room in front of the person.
  card.style.fontSize = r3(W * .034) + "px"; card.style.width = r3(.78 / .034) + "em";
  var row = el("div", "row", card), lab = el("div", "lab", row), val = el("div", "val", row);
  lab.textContent = b.text || ""; val.textContent = b.value || "";
  if (!b.text) lab.style.visibility = "hidden";
  var pad = W * .034 * .85 * 2, cw = W * .78 - pad - 2, ch = W * .26;
  var plot = el("div", "pu-plot", card); plot.style.height = r3(ch / (W * .034)) + "em";
  var svg = puSvg(plot, cw, ch), py = ch * .14, beats = 4, d = "", pts = []; svg.style.width = "100%"; svg.style.height = "100%";
  var base = function (u) { var r = neg ? 1 - u * .55 : u * .55; return ch - py - (ch - py * 2) * (.12 + r * .5); };
  pts.push([0, base(0)]);
  for (var i = 0; i < beats; i++) {
    var u = (i + .6) / (beats + .4), bx = cw * u, y0 = base(u), amp = (ch - py * 2) * (.18 + .08 * (neg ? beats - i : i + 1)), s = 9 * U;
    pts.push([bx - s * 2.2, y0], [bx - s, y0 + amp * .14], [bx, y0 - amp], [bx + s * .9, y0 + amp * .32], [bx + s * 1.9, y0]);
  }
  var endY = neg ? ch - py : py;
  pts.push([cw * .93, base(.95)], [cw, endY]);
  pts.forEach(function (p, k) { d += (k ? "L" : "M") + r3(p[0]) + " " + r3(Math.max(2, Math.min(ch - 2, p[1]))); });
  var line = svgEl("path", { d: d, fill: "none", stroke: "#6F9BFF", "stroke-width": r3(4.5 * U), "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
  line.style.filter = "drop-shadow(0 0 " + r3(5 * U) + "px rgba(" + PU_RGB + ",.95))";
  var len = line.getTotalLength();
  var dot = svgEl("circle", { r: r3(7 * U), fill: "#fff" }, svg);
  dot.style.filter = "drop-shadow(0 0 " + r3(8 * U) + "px " + PU_BLUE + ")";
  var ring = svgEl("circle", { cx: r3(cw), cy: r3(endY), r: r3(9 * U), fill: "none", stroke: "#8FB0FF", "stroke-width": r3(2 * U) }, svg);
  place(card, "chest");
  var count = counter(val, b, PU_CHART - .25);
  return function (t) {
    var l = life(t, b.start, b.end, .4, .24); if (!l) { hide(card); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .18) * l.q, dr = E.inOut(clamp((l.t - .25) / (PU_CHART - .25)));
    show(card, r3(o));
    card.style.transform = "translateY(" + r3((1 - p) * 36 * U - (1 - l.q) * 18 * U) + "px) scale(" + r3(.95 + .05 * p) + ")";
    puDraw(line, len, dr);
    var at = line.getPointAtLength(len * Math.max(.001, dr));
    dot.setAttribute("cx", r3(at.x)); dot.setAttribute("cy", r3(at.y));
    var on = l.t > .3 ? 1 : 0; dot.style.opacity = on;
    var land = clamp((l.t - PU_CHART) / .6);
    ring.style.opacity = r3(land > 0 ? 1 - land : 0); ring.setAttribute("r", r3((9 + 30 * E.out(land)) * U));
    return r3(o) + ":" + r3(p) + ":" + r3(dr) + ":" + r3(land) + ":" + count(l.t - .25);
  };
}

/* Numbered rows: each comes in as it's said and lights up, the ones before it dimming. */
function puStack(b) {
  var W = D.W, items = b.items || [], e = el("div", "pu-stack");
  e.style.width = r3(W * .8) + "px"; e.style.fontSize = r3(W * .043) + "px";
  if (b.text) { var tt = el("div", "t", e); tt.textContent = b.text; }
  var rows = items.map(function (it, i) {
    var r = el("div", "pu-row pu-glass", e), nn = el("span", "n", r), tx = el("span", "", r);
    nn.textContent = (i < 9 ? "0" : "") + (i + 1); tx.textContent = it.text;
    return { e: r, n: nn, at: it.at };
  });
  rows.forEach(function (r) { var w = r.e.scrollWidth; if (w > W * .8) r.e.style.fontSize = r3(Math.max(.6, W * .8 / w)) + "em"; });
  fitHeight(e, W * .026);
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .3, .24); if (!l) { hide(e); return ""; }
    show(e, r3(clamp(l.t / .14) * l.q));
    e.style.transform = "translateY(" + r3((1 - l.q) * 16 * U) + "px)";
    var cur = -1; rows.forEach(function (r, i) { if (t >= r.at - .05) cur = i; });
    var key = r3(l.q) + ":" + cur;
    rows.forEach(function (r, i) {
      var a = E.out(clamp((t - r.at + .05) / .3));
      r.e.style.opacity = r3(a * (i === cur ? 1 : .55));
      r.e.style.transform = "translateX(" + r3((1 - a) * -46 * U) + "px)";
      var lit = i === cur ? a : 0;
      r.e.style.borderColor = "rgba(120,160,255," + r3(.36 + .55 * lit) + ")";
      r.e.style.boxShadow = lit > .01 ? "0 0 " + r3(.9 * lit) + "em rgba(" + PU_RGB + "," + r3(.55 * lit) + "),0 .4em 1.2em rgba(0,0,0,.45)" : "0 .4em 1.2em rgba(0,0,0,.45)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* A crowd on dark glass: rows of figures come in, one lights electric blue and rings pulse out of it; a count over them. */
function puCrowd(b) {
  // Two rows where the room in front of the person is short (a close-up), so the crowd and its words stay big.
  var W = D.W, e = el("div", "pu-crowd pu-glass"), Zr = zone(), cols = 7, rows = Zr.bottom - Zr.top < W * .5 ? 2 : 3, gw = W * .78, cell = gw / cols, gh = cell * 1.05 * rows;
  // Sized in em (its count, figures and words), so place() can shrink it to the room in front of the person.
  var em = W * .034; e.style.fontSize = r3(em) + "px";
  var num = null, count = null;
  if (b.value) { var nb = el("div", "pu-big", e); num = el("span", "", nb); num.textContent = b.value; nb.style.fontSize = r3(fit(nb, W * .8, W * .14, W * .08, num) / em) + "em"; count = counter(num, b, .8); }
  var holder = el("div", "", e); holder.style.position = "relative"; holder.style.width = r3(gw / em) + "em"; holder.style.height = r3(gh / em) + "em"; holder.style.marginTop = r3(.02 / .034) + "em";
  var svg = puSvg(holder, gw, gh), figs = [], lit = 10; svg.style.width = "100%"; svg.style.height = "100%";
  var at = function (i) { var c = i % cols, r = Math.floor(i / cols); return [cell * (c + .5), cell * 1.05 * (r + .55)]; };
  var rings = [0, 1].map(function () { var c = at(lit); return svgEl("circle", { cx: r3(c[0]), cy: r3(c[1]), r: r3(cell * .4), fill: "none", stroke: "#7FA4FF", "stroke-width": r3(2.2 * U) }, svg); });
  for (var i = 0; i < cols * rows; i++) {
    var c = at(i), s = cell * .3, g = svgEl("g", {}, svg);
    svgEl("circle", { cx: r3(c[0]), cy: r3(c[1] - s * .78), r: r3(s * .42) }, g);
    svgEl("path", { d: "M" + r3(c[0] - s * .78) + " " + r3(c[1] + s * .95) + "Q" + r3(c[0] - s * .78) + " " + r3(c[1] - s * .12) + " " + r3(c[0]) + " " + r3(c[1] - s * .12) + "Q" + r3(c[0] + s * .78) + " " + r3(c[1] - s * .12) + " " + r3(c[0] + s * .78) + " " + r3(c[1] + s * .95) + "Z" }, g);
    g.setAttribute("fill", "rgba(214,224,245,.5)");
    figs.push({ g: g, c: c });
  }
  if (b.text) { var lb = el("div", "pu-lab", e), ls = el("span", "", lb); ls.textContent = b.text; lb.style.fontSize = r3(fit(lb, W * .84, W * .036, W * .024, ls) / em) + "em"; lb.style.marginTop = r3(.02 / .034) + "em"; }
  place(e, "chest");
  return function (t) {
    var l = life(t, b.start, b.end, .4, .24); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .18) * l.q, key = r3(o) + ":" + r3(p);
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 30 * U - (1 - l.q) * 16 * U) + "px)";
    figs.forEach(function (f, i) {
      var a = E.out(clamp((l.t - (i % cols) * .025 - Math.floor(i / cols) * .05) / .28));
      f.g.style.opacity = r3(a);
      f.g.setAttribute("transform", "translate(0 " + r3((1 - a) * 14 * U) + ")");
      key += ":" + r3(a);
    });
    var on = E.out(clamp((l.t - PU_LIGHT_AT) / .2));
    figs[lit].g.setAttribute("fill", on > .5 ? "#4F82FF" : "rgba(214,224,245,.5)");
    figs[lit].g.style.filter = on > .5 ? "drop-shadow(0 0 " + r3(9 * U) + "px rgba(" + PU_RGB + ",.95))" : "none";
    rings.forEach(function (rg, k) {
      var q = clamp((l.t - PU_LIGHT_AT - k * .35) / .9);
      rg.style.opacity = r3(on * (q > 0 && q < 1 ? 1 - q : 0)); rg.setAttribute("r", r3(cell * (.36 + .9 * E.out(q))));
      key += ":" + r3(q);
    });
    if (count) key += ":" + count(l.t - .2);
    return key + ":" + r3(on);
  };
}

/* A toggle: its words and a switch that flips on as its word is said, the track filling blue. */
function puToggle(b) {
  var W = D.W, e = el("div", "pu-tog pu-glass"), tx = el("span", "", e); tx.textContent = b.text;
  var sw = el("span", "pu-sw", e), fl = el("span", "pu-fill", sw), kn = el("span", "pu-knob", sw);
  fit(e, W * .84, W * .05, W * .03, e);
  place(e, "chest");
  var flip = (b.items && b.items[0]) ? b.items[0].at : b.start + .6;
  var travel = function () { return sw.getBoundingClientRect().width - kn.getBoundingClientRect().width - parseFloat(getComputedStyle(kn).left) * 2; };
  var dist = travel();
  return function (t) {
    var l = life(t, b.start, b.end, .34, .24); if (!l) { hide(e); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .14) * l.q;
    show(e, r3(o));
    e.style.transform = "translateY(" + r3((1 - p) * 30 * U - (1 - l.q) * 16 * U) + "px) scale(" + r3(.94 + .06 * p) + ")";
    var f = E.backS(clamp((t - flip) / .28)), lit = clamp((t - flip) / .2);
    kn.style.transform = "translateX(" + r3(dist * f) + "px)";
    fl.style.opacity = r3(lit);
    tx.style.opacity = r3(.72 + .28 * lit);
    var glow = clamp((t - flip) / .1) * (1 - clamp((t - flip - .15) / .5));
    e.style.boxShadow = "0 .4em 1.2em rgba(0,0,0,.45),0 0 " + r3(1.1 * glow) + "em rgba(" + PU_RGB + "," + r3(.7 * glow) + ")";
    return r3(o) + ":" + r3(p) + ":" + r3(f) + ":" + r3(lit) + ":" + r3(glow);
  };
}

/* A cursor of our own: an arrow with a soft shadow, in an SVG of its size. */
function puCursorEl(parent, size) {
  var cur = svgEl("svg", { width: r3(size * .7), height: r3(size), viewBox: "-2 -2 23 32", "class": "pu-cur" }, parent);
  svgEl("path", { d: PU_CURSOR, fill: "#FFFFFF", stroke: "#0B1230", "stroke-width": "1.6", "stroke-linejoin": "round" }, cur);
  cur.style.filter = "drop-shadow(0 " + r3(3 * U) + "px " + r3(5 * U) + "px rgba(0,0,0,.45))";
  return cur;
}
/* A cursor gliding in from below right to (x, y), pressing at the click, then easing off; the ring rippling out. */
function puClicker(parent, x, y, at, ring) {
  var size = 62 * U, cur = puCursorEl(parent, size);
  return function (t) {
    var g = E.inOut(clamp((t - (at - .62)) / .5)), press = clamp((t - at + .04) / .08) * (1 - clamp((t - at - .1) / .12));
    var away = E.out(clamp((t - at - .3) / .5));
    var cx = x + (1 - g) * 180 * U + away * 26 * U, cy = y + (1 - g) * 230 * U + away * 34 * U;
    cur.style.opacity = r3(clamp((t - (at - .62)) / .12));
    cur.style.transform = "translate(" + r3(cx) + "px," + r3(cy) + "px) scale(" + r3(1 - .12 * press) + ")";
    var q = clamp((t - at) / .6);
    if (ring) { ring.style.opacity = r3(q > 0 && q < 1 ? (1 - q) * .9 : 0); ring.style.transform = "scale(" + r3(.6 + 1.2 * E.out(q)) + ")"; }
    return r3(g) + ":" + r3(press) + ":" + r3(away) + ":" + r3(q);
  };
}

/* A button with its words and an arrow, glowing; a cursor glides in and clicks it, a ring ripples out. */
function puClick(b) {
  var W = D.W, e = el("div", "pu-cl"), btn = el("div", "pu-btn", e), tx = el("span", "", btn); tx.textContent = b.text;
  var ar = el("span", "", btn); ar.innerHTML = icon("arrow");
  e.style.position = "absolute"; e.style.padding = r3(40 * U) + "px " + r3(60 * U) + "px " + r3(90 * U) + "px";
  fit(btn, W * .7, W * .052, W * .03, btn);
  var pos = place(e, "chest"), br = btn.getBoundingClientRect();
  var bx = br.left - pos.x, by = br.top - pos.y, bw = br.width, bh = br.height;
  var ring = el("div", "pu-pulse", e); puBox(ring, bx - 10 * U, by - 10 * U, bw + 20 * U, bh + 20 * U); ring.style.borderRadius = r3(bh) + "px";
  var at = (b.items && b.items[0]) ? b.items[0].at : b.start + .9;
  var click = puClicker(e, bx + bw * .62, by + bh * .55, at, ring);
  return function (t) {
    var l = life(t, b.start, b.end, .34, .24); if (!l) { hide(e); return ""; }
    var p = E.backS(l.p), o = clamp(l.t / .14) * l.q;
    show(e, r3(o));
    var press = clamp((t - at + .02) / .08) * (1 - clamp((t - at - .08) / .16));
    btn.style.transform = "translateY(" + r3((1 - p) * 26 * U - (1 - l.q) * 14 * U) + "px) scale(" + r3((.9 + .1 * p) * (1 - .06 * press)) + ")";
    var lit = clamp((t - at) / .08) * (1 - clamp((t - at - .2) / .6));
    btn.style.filter = lit > .01 ? "brightness(" + r3(1 + .35 * lit) + ")" : "none";
    return r3(o) + ":" + r3(p) + ":" + r3(press) + ":" + r3(lit) + ":" + click(t);
  };
}

/* A full-screen night scene, in with a blur-zoom: a small line, a glowing headline (or a number counting up), a line in
   a blue box, or the call to action's button, clicked. The lit backdrop is a still under it (lookDrawings); the scene's
   own drawing has the backdrop unlit while it comes and goes, and fades that off once the still is in. */
function puScene(b) {
  var W = D.W, H = D.H, sc = el("div", "pu-scene"); puBox(sc, 0, 0, W, H);
  // A corner stays cut (2 px), so no frame is fully opaque: Chrome saves one with no transparency as a PNG without
  // alpha, and a drawing whose frames change format midway breaks the final pass (see crScene). The cut is on the
  // frame, which doesn't move; what's in it zooms.
  sc.style.clipPath = "polygon(0 2px,2px 0,100% 0,100% 100%,0 100%)";
  var zm = el("div", "pu-zm", sc);
  var flat = puBackdrop(zm, b.variant || 0, false);
  var stk = el("div", "pu-stk", zm); stk.style.left = r3(W * .06) + "px"; stk.style.width = r3(W * .88) + "px";
  var parts = [], count = null, click = null, ring = null, btn = null;
  if (b.kicker) { var k = el("div", "pu-kick", stk), ks = el("span", "", k); ks.textContent = b.kicker; fit(k, W * .84, W * .036, W * .024, ks); parts.push({ e: k, at: .16, z: 1.2 }); }
  if (b.value) {
    var nb = el("div", "pu-head", stk), ns = el("span", "", nb); ns.textContent = b.value;
    fit(nb, W * .86, W * .4, W * .14, ns); nb.style.marginTop = r3(W * .02) + "px";
    parts.push({ e: nb, at: .22, z: 1.5 }); count = counter(ns, b, .9);
  } else {
    var hd = el("div", "pu-head", stk), hs = el("span", "", hd); hs.textContent = b.text.toUpperCase();
    fitHeading(hd, hs, W * .88, W * (b.icon ? .17 : .24), W * .09, H * (b.icon ? .26 : .3));
    hd.style.marginTop = r3(W * .02) + "px";
    parts.push({ e: hd, at: .22, z: 1.5 });
    if (b.tail) {
      var tl = el("div", "", stk), tw = el("span", "pu-tail", tl), tbg = el("i", "pu-kbg", tw), tt = el("span", "pu-kt", tw); tt.textContent = b.tail;
      tt.style.fontSize = "1em"; fit(tl, W * .84, W * .075, W * .042, tw); tl.style.marginTop = r3(W * .045) + "px";
      parts.push({ e: tl, at: .48, z: 1.1, wipe: tbg });
    }
    if (b.icon) {
      var bw = el("div", "", stk); bw.style.position = "relative"; bw.style.marginTop = r3(W * .07) + "px";
      btn = el("div", "pu-btn pu-round", bw); btn.style.fontSize = r3(W * .07) + "px"; btn.innerHTML = icon(b.icon) || icon("arrow");
      parts.push({ e: bw, at: .5, z: 1.1 });
      ring = el("div", "pu-pulse", bw); var br = btn.getBoundingClientRect(), wr = bw.getBoundingClientRect();
      puBox(ring, br.left - wr.left - 10 * U, br.top - wr.top - 10 * U, br.width + 20 * U, br.height + 20 * U); ring.style.borderRadius = r3(br.height) + "px";
      var at = (b.items && b.items[0]) ? b.items[0].at - b.start : 1.1;
      click = { f: puClicker(bw, br.left - wr.left + br.width * .64, br.top - wr.top + br.height * .55, at, ring), at: at };
    }
  }
  var hh = stk.getBoundingClientRect().height;
  stk.style.top = r3(H * .46 - hh / 2) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .34, .34); if (!l) { hide(sc); return ""; }
    show(sc, 1);
    var lt = l.t, te = (1 - l.q) * .34, k = E.out(clamp(lt / .34)), x = E.inOut(clamp((te - .06) / .28));
    sc.style.opacity = r3(clamp(lt / .14) * (1 - x));
    var z = puZoom(zm, k, x, 1.16, 22 * U);
    // The unlit backdrop: on while the scene comes in, off once the still is under it, back on before the still goes.
    var fo = te > 0 ? clamp(te / .1) : 1 - clamp((lt - .48) / .12);
    if (fo > .002) { flat.style.visibility = "visible"; flat.style.opacity = r3(fo); } else flat.style.visibility = "hidden";
    var key = z + ":" + r3(fo) + ":" + r3(x);
    parts.forEach(function (p) {
      var a = E.out(clamp((lt - p.at) / .36));
      p.e.style.opacity = r3(a);
      p.e.style.transform = "scale(" + r3(1 + (p.z - 1) * (1 - a)) + ")";
      p.e.style.filter = a < .98 ? "blur(" + r3((1 - a) * 10 * U) + "px)" : "none";
      if (p.wipe) p.wipe.style.clipPath = "inset(-20% " + r3((1 - E.inOut(clamp((lt - p.at) / .3))) * 100) + "% -20% 0)";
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

/* The scene's backdrop: deep night blue; lit (the still under a scene): a wide blue glow behind the words, a floor of
   glowing grid lines running away, fine scanlines and a vignette. Odd sections light it from higher up. */
function puBackdrop(parent, variant, lit) {
  var bk = el("div", "pu-back", parent), W = D.W, H = D.H, hi = (variant || 0) % 2 === 1;
  if (parent === root) puBox(bk, 0, 0, W, H);
  el("div", "bg", bk);
  if (!lit) return bk;
  var cy = hi ? 40 : 47;
  el("div", "", bk).style.background = "radial-gradient(ellipse 80% 30% at 50% " + cy + "%,rgba(" + PU_RGB + ",.42),rgba(" + PU_RGB + ",.12) 50%,rgba(" + PU_RGB + ",0) 75%)";
  el("div", "", bk).style.background = "radial-gradient(ellipse 50% 9% at 50% " + (cy + 1) + "%,rgba(160,190,255,.22),rgba(160,190,255,0) 80%)";
  var svg = puSvg(bk, W, H), hz = H * (hi ? .7 : .74), vx = W / 2;
  for (var i = -9; i <= 9; i++) svgEl("path", { d: "M" + r3(vx + i * W * .02) + " " + r3(hz) + "L" + r3(vx + i * W * .2) + " " + r3(H), stroke: "rgba(110,150,255," + r3(.26 - Math.abs(i) * .012) + ")", "stroke-width": r3(1.6 * U) }, svg);
  for (var j = 0; j < 9; j++) { var y = hz + (H - hz) * Math.pow(j / 8, 1.8); svgEl("path", { d: "M0 " + r3(y) + "H" + W, stroke: "rgba(110,150,255," + r3(.08 + j * .02) + ")", "stroke-width": r3(1.4 * U) }, svg); }
  svgEl("path", { d: "M0 " + r3(hz) + "H" + W, stroke: "rgba(150,185,255,.55)", "stroke-width": r3(2 * U) }, svg).style.filter = "drop-shadow(0 0 " + r3(8 * U) + "px rgba(" + PU_RGB + ",.9))";
  el("div", "", bk).style.background = "repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0px,rgba(255,255,255,.025) 1px,rgba(0,0,0,0) 1px,rgba(0,0,0,0) " + r3(Math.max(3, 4 * U)) + "px)";
  el("div", "", bk).style.background = "radial-gradient(ellipse 90% 75% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.6) 100%)";
  return bk;
}
`;

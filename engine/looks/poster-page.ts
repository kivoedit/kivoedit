/**
 * Poster's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, fitHeight, place, zone, metrics, capTop, counter, starburst, words...). Pure: no Node
 * imports.
 *
 *  set     a 1980s poster behind the speaker, one still per variant (drawn once, held by FFmpeg): rays or rings around
 *          the head, a checkered floor to a horizon, a striped sun setting behind the head, halftone dots with a colour
 *          band, a spotlight on a dark stage; the full-screen posters' two: a flat colour with tone-on-tone rays or
 *          rings in a cream frame
 *  big     the headline: the phrase's hero word in a chunky condensed face, gold, red or blue, a thin outline and a
 *          hard stepped shadow; it lands with a small drop and settles, then holds still
 *  say     the captions: a few words in tiny caps on an ink tag, each brightening as it's said, the strong word in the
 *          poster's accent
 *  chip    a script line on a torn paper strip with a piece of tape, slid in from the side, tilted
 *  number  a big figure counting up on a starburst, its label on a strip
 *  list    numbered cards stacking as each item is said, the title on a strip
 *  scene   a full-screen poster (the speaker hidden, the set alone under it): a small line, a huge headline, a strip;
 *          or a figure counting up; or the call to action with a round arrow
 *
 * Every frame is computed from t (no clocks), and whatever is still returns the same key, so the capture reuses the
 * frame: a headline or a strip costs its entrance and exit, not its hold.
 */

import { POSTER_COUNT } from "./poster";

export const POSTER_CSS = String.raw`
/* Poster */
.po-hero{left:0;width:100%;text-align:center;font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.92;white-space:nowrap}
.po-hero span,.po-num span{display:inline-block;padding:0 .05em;paint-order:stroke fill}
.po-big span{display:inline-block;paint-order:stroke fill}
.po-say{text-align:center;line-height:1}
.po-tag{display:inline-block;font-family:'Bebas Neue','Noto Sans Devanagari';font-weight:400;letter-spacing:.075em;color:#F6EBD2;background:#1B1511;padding:.2em .5em .12em .58em;white-space:nowrap;line-height:1;box-shadow:.07em .07em 0 rgba(27,21,17,.3)}
.po-sw{position:relative;display:inline-block;filter:drop-shadow(.05em .07em 0 rgba(27,21,17,.38))}
.po-strip{padding:.28em .95em .36em;background:linear-gradient(176deg,#FCF4E1 0%,#F3E6C7 62%,#EBDCB8 100%);color:#1B1511;font-family:'Great Vibes','Instrument Serif','Noto Serif','Noto Sans Devanagari',Georgia,serif;font-style:italic;font-weight:400;line-height:1.14;white-space:nowrap;letter-spacing:0}
.po-strip .w{display:inline}
.po-hl{color:var(--d)}
.po-tape{position:absolute;left:-.5em;top:-.24em;width:2.1em;height:.58em;background:rgba(246,214,148,.82);transform:rotate(-27deg);box-shadow:0 .02em .04em rgba(27,21,17,.18)}
.po-count{display:flex;flex-direction:column;align-items:center}
.po-star{position:absolute;z-index:-1}
.po-num{font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:1;white-space:nowrap;text-transform:uppercase}
.po-lab{margin-top:-.1em;transform:rotate(-2.5deg)}
.po-cards{display:flex;flex-direction:column;align-items:stretch}
.po-ctitle{align-self:center;margin-bottom:.42em;font-size:1.1em}
.po-card{display:flex;align-items:center;gap:.5em;padding:0 .8em 0 0;margin-top:.16em;border:.055em solid #1B1511;box-shadow:.1em .1em 0 #1B1511;white-space:nowrap}
.po-cn{flex:none;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:1.6em;padding:.12em .28em .08em;background:#1B1511;color:#F6EBD2;font-family:'Anton','Noto Sans Devanagari';font-size:1.05em;line-height:1}
.po-ct{font-family:'Bebas Neue','Noto Sans Devanagari';letter-spacing:.045em;color:#1B1511;font-size:1.16em;line-height:1;padding:.2em 0 .1em}
.po-scene{left:0;top:0;overflow:hidden}
.po-stack{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center}
.po-kick{display:flex;align-items:center;gap:.7em;font-family:'Inter','Noto Sans Devanagari';font-weight:800;letter-spacing:.3em;text-transform:uppercase;white-space:nowrap;line-height:1.2;color:#F6EBD2;text-shadow:.06em .06em 0 rgba(27,21,17,.55)}
.po-kick i{display:block;width:1.7em;height:.13em;background:currentColor;box-shadow:.06em .06em 0 rgba(27,21,17,.55)}
.po-kick span{padding-left:.3em}
.po-big{font-family:'Anton','Noto Sans Devanagari';font-weight:400;line-height:.9;white-space:nowrap}
.po-go{display:flex;align-items:center;justify-content:center;width:1.8em;height:1.8em;border-radius:50%;color:#1B1511;background:#F6EBD2;border:.06em solid #1B1511;box-shadow:.09em .09em 0 #1B1511}
.po-go svg{width:52%;height:52%;fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}
`;

export const POSTER_JS = String.raw`
/* ---------- Poster ---------- */
var PO_COUNT = ${POSTER_COUNT}, PO_INK = "#1B1511", PO_CREAM = "#F6EBD2";
var POC = { tomato: "#E2462F", mustard: "#F3B23A", gold: "#F7C548", cobalt: "#2747C8", teal: "#14857A", pink: "#EF6F95", orange: "#F07A2A", navy: "#18224A", plum: "#4A1D45", sky: "#8FD5E2" };
/* The posters, in the order the sections take them (engine/looks/poster.ts posterScenes): a pattern and its colours
   (bg, a, b, c, d), then the headline's fill (f), outline (o) and stepped shadow (x); hot: the accent on the ink tag;
   deep: the accent on paper; burst: the star behind a figure; cards: the cards' colours. 12 and 13 are the
   full-screen posters'. */
var PO_SETS = [
  { p: "rays", bg: POC.orange, a: POC.mustard, b: "#FBD27A", f: POC.cobalt, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.cobalt, burst: PO_CREAM, cards: [PO_CREAM, POC.sky, POC.gold] },
  { p: "rings", bg: PO_CREAM, a: POC.tomato, b: PO_CREAM, f: POC.gold, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.tomato, burst: POC.cobalt, cards: [POC.gold, PO_CREAM, POC.sky] },
  { p: "floor", bg: "#0F6F66", c: "#7CCBBE", d: POC.gold, a: PO_CREAM, b: POC.tomato, f: POC.gold, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.teal, burst: POC.tomato, cards: [PO_CREAM, POC.gold, POC.pink] },
  { p: "sunset", bg: POC.navy, c: POC.plum, d: POC.pink, a: "#FFD86B", b: POC.tomato, f: POC.tomato, o: PO_CREAM, x: PO_INK, hot: POC.pink, deep: POC.tomato, burst: POC.gold, cards: [PO_CREAM, POC.pink, POC.gold] },
  { p: "dots", bg: POC.pink, a: PO_CREAM, b: POC.mustard, f: POC.cobalt, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.cobalt, burst: POC.mustard, cards: [PO_CREAM, POC.gold, POC.sky] },
  { p: "spot", bg: POC.plum, a: PO_CREAM, b: POC.gold, f: POC.gold, o: PO_INK, x: POC.tomato, hot: POC.gold, deep: POC.tomato, burst: POC.tomato, cards: [POC.gold, PO_CREAM, POC.pink] },
  { p: "rays", bg: POC.teal, a: "#1D9C8D", b: "#FFD86B", f: POC.tomato, o: PO_CREAM, x: PO_INK, hot: "#FF9A52", deep: POC.teal, burst: POC.gold, cards: [PO_CREAM, POC.gold, POC.pink] },
  { p: "rings", bg: POC.cobalt, a: POC.sky, b: POC.cobalt, f: POC.gold, o: PO_INK, x: PO_INK, hot: POC.sky, deep: POC.cobalt, burst: POC.tomato, cards: [PO_CREAM, POC.sky, POC.gold] },
  { p: "floor", bg: "#E8557F", c: "#F79A5B", d: "#FFE08A", a: POC.cobalt, b: PO_CREAM, f: POC.gold, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.cobalt, burst: POC.cobalt, cards: [PO_CREAM, POC.gold, POC.sky] },
  { p: "sunset", bg: "#0E5F5A", c: "#3E9C8C", d: "#F6C866", a: "#FFE7A0", b: POC.orange, f: POC.cobalt, o: PO_CREAM, x: PO_INK, hot: POC.gold, deep: POC.cobalt, burst: POC.gold, cards: [PO_CREAM, POC.gold, POC.sky] },
  { p: "dots", bg: POC.mustard, a: POC.tomato, b: POC.cobalt, f: POC.tomato, o: PO_INK, x: PO_INK, hot: "#FF6B52", deep: POC.tomato, burst: POC.cobalt, cards: [PO_CREAM, POC.sky, POC.pink] },
  { p: "spot", bg: POC.navy, a: "#FFD27A", b: POC.pink, f: POC.tomato, o: PO_CREAM, x: PO_INK, hot: POC.pink, deep: POC.tomato, burst: POC.gold, cards: [PO_CREAM, POC.pink, POC.gold] },
  { p: "field", bg: POC.tomato, a: "#CC3A24", b: PO_CREAM, f: PO_CREAM, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.tomato, burst: POC.gold, cards: [PO_CREAM, POC.gold, POC.sky] },
  { p: "field", bg: POC.cobalt, a: "#213FB3", b: PO_CREAM, f: POC.gold, o: PO_INK, x: PO_INK, hot: POC.gold, deep: POC.cobalt, burst: POC.tomato, cards: [PO_CREAM, POC.gold, POC.sky] }
];
function poS(b) { return PO_SETS[(b.variant || 0) % PO_SETS.length]; }

function poster(b) {
  switch (b.kind) {
    case "big": return poHero(b);
    case "say": return poSay(b);
    case "chip": return poStrip(b);
    case "number": return poCounter(b);
    case "list": return poCards(b);
    case "scene": return poScene(b);
  }
  return null;
}

/* A hard stepped shadow down and to the right (k: 0..1 of its depth), and a soft one under it. */
function poDepth(px, color, k) {
  var d = px * .045 * k, n = Math.max(1, Math.min(14, Math.round(d / Math.max(1, 1.6 * U)))), out = [];
  for (var i = 1; i <= n; i++) { var o = r3(d * i / n); out.push(o + "px " + o + "px 0 " + color); }
  out.push(r3(d + px * .012) + "px " + r3(d + px * .03) + "px " + r3(px * .04) + "px rgba(0,0,0," + r3(.28 * k) + ")");
  return out.join(",");
}
/* Poster type: the fill, an outline outside the letters, and the stepped shadow. */
function poType(span, S, px) {
  span.style.color = S.f;
  span.style.webkitTextStroke = r3(Math.max(3 * U, px * .036)) + "px " + S.o;
  span.style.textShadow = poDepth(px, S.x, 1);
}

/* The headline: behind the head with the head over the lower quarter of its letters, or (a close-up) in front on the
   chest; it drops in a little big and tilted, its shadow growing under it, and settles. */
function poHero(b) {
  var S = poS(b), g = G.head, W = D.W, H = D.H, A = metrics("Anton", 400), front = b.z === "front";
  var box = el("div", "po-hero"), span = el("span", "", box); span.textContent = b.text;
  var size, letters;
  if (!front) {
    var floor = H * .072, room = Math.max(H * .05, g.top - floor);
    size = fit(box, W * .9, clamp(room / (A.cap * .74), W * .15, W * .42), W * .1, span);
    letters = Math.max(floor, g.top - size * A.cap * .74);
  } else {
    var Z = zone(), rz = Math.max(H * .08, Z.bottom - Z.top);
    size = fit(box, W * .9, clamp(rz * .8 / A.cap, W * .13, W * .36), W * .09, span);
    letters = Z.top + Math.max(0, (rz - size * A.cap) / 2);
  }
  box.style.top = r3(letters - size * capTop(A, .92)) + "px";
  poType(span, S, size);
  var tilt = [0, -2.5, 0, 2, -1.5, 0][(b.tone || 0) % 6];
  return function (t) {
    var l = life(t, b.start, b.end, .24, .12); if (!l) { hide(box); return ""; }
    var p = E.out(l.p), o = clamp(l.t / .07) * l.q, s = (1.2 - .2 * p) * (1 + (1 - l.q) * .05);
    show(box, r3(o));
    box.style.transform = "rotate(" + r3(tilt * p - 3 * (1 - p)) + "deg) scale(" + r3(s) + ")";
    span.style.textShadow = poDepth(size, S.x, p);
    return r3(o) + ":" + r3(p) + ":" + r3(s);
  };
}

/* Captions: tiny caps on an ink tag, low; the words not yet said dim, each brightening as it's said. */
function poSay(b) {
  var S = poS(b), items = b.items || [], c = D.captions || { top: .7, bottom: .775 }, W = D.W, H = D.H;
  var box = el("div", "po-say"); box.style.left = "0"; box.style.width = W + "px";
  var tag = el("span", "po-tag", box), ws = [];
  items.forEach(function (it, i) {
    if (i) tag.appendChild(document.createTextNode(" "));
    var w = el("span", "w", tag); w.textContent = it.text;
    if (it.key) w.style.color = S.hot;
    ws.push({ e: w, at: it.at });
  });
  fit(box, W * .86, W * .058, W * .034, tag);
  var h = box.getBoundingClientRect().height, top = c.top * H, room = (c.bottom - c.top) * H;
  box.style.top = r3(top + Math.max(0, (room - h) / 2)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .12, .12); if (!l) { hide(box); return ""; }
    var o = clamp(l.t / .08) * l.q;
    show(box, r3(o));
    var key = r3(o);
    ws.forEach(function (w) { var a = clamp((t - w.at + .03) / .1); w.e.style.opacity = r3(.42 + .58 * a); key += ":" + r3(a); });
    return key;
  };
}

/* A strip of paper torn at both ends: ragged short edges, the long ones a little uneven. */
function poTear(seed) {
  var pts = [], i, n = 12, m = 7;
  for (i = 0; i <= n; i++) pts.push(r3(2 + i / n * 96) + "% " + r3(rnd(seed + i) * 5) + "%");
  for (i = 0; i <= m; i++) pts.push(r3(100 - rnd(seed + 30 + i) * 3.4) + "% " + r3(i / m * 100) + "%");
  for (i = n; i >= 0; i--) pts.push(r3(2 + i / n * 96) + "% " + r3(100 - rnd(seed + 60 + i) * 5) + "%");
  for (i = m; i >= 0; i--) pts.push(r3(rnd(seed + 90 + i) * 3.4) + "% " + r3(i / m * 100) + "%");
  return "polygon(" + pts.join(",") + ")";
}
/* A script line on a torn strip with a piece of tape: its accent word in the poster's deep accent. */
function poPaper(parent, text, accent, deep, seed) {
  var wrap = el("div", "po-sw", parent), paper = el("div", "po-strip", wrap), tx = el("span", "", paper);
  words(tx, text, accent, "po-hl");
  wrap.style.setProperty("--d", deep);
  paper.style.clipPath = poTear(seed);
  el("div", "po-tape", wrap);
  return wrap;
}
/* A front graphic's tape or starburst reaches above its box, and a strip is tilted: moved down (as far as the room
   allows) so what it draws stays clear of the chin, not only its box. over: how far it draws above its box. */
function poClear(e, over) {
  var Z = zone(), y = parseFloat(e.style.top) || 0, h = e.getBoundingClientRect().height;
  var dy = Math.min(G.head.chin + D.H * .045 - (y - over), Z.bottom - (y + h));
  if (dy > 0) e.style.top = r3(y + dy) + "px";
}
/* Fits a strip to maxW, onto two lines when one would be too small. */
function poFitPaper(wrap, maxW, maxPx, minPx) {
  var px = fit(wrap, maxW, maxPx, minPx, wrap);
  if (wrap.getBoundingClientRect().width > maxW + 1) {
    var paper = wrap.firstChild; paper.style.whiteSpace = "normal"; paper.style.maxWidth = r3(maxW) + "px"; paper.style.textAlign = "center";
    paper.style.setProperty("text-wrap", "balance");
  }
  return px;
}

/* A script line on a torn strip, slid in from its side and tilted; then still. */
function poStrip(b) {
  var S = poS(b), W = D.W, wrap = poPaper(root, b.text, b.accent, S.deep, b.id * 7 + 3);
  var px = poFitPaper(wrap, W * .84, W * .09, W * .05);
  place(wrap, b.slot === "behind" ? "chest" : b.slot);
  poClear(wrap, px * .5);
  var dir = b.slot === "right" ? 1 : -1, rot = dir * (2.2 + rnd(b.id + 5) * 1.6);
  return function (t) {
    var l = life(t, b.start, b.end, .3, .18); if (!l) { hide(wrap); return ""; }
    var p = E.backS(l.p), o = clamp(l.t / .08) * l.q;
    show(wrap, r3(o));
    wrap.style.transform = "translate(" + r3((1 - p) * dir * 110 * U) + "px," + r3((1 - l.q) * -16 * U) + "px) rotate(" + r3(rot + (1 - p) * dir * 9) + "deg)";
    return r3(o) + ":" + r3(p);
  };
}

/* A big figure counting up on a starburst that turns in under it, its label on a strip below; the two together sized to
   the room in front of the person. */
function poCounter(b) {
  var S = poS(b), W = D.W, Z = zone(), room = Math.max(D.H * .1, Z.bottom - Z.top), box = el("div", "po-count");
  var star = el("div", "po-star", box), num = el("div", "po-num", box), ns = el("span", "", num); ns.textContent = b.value;
  var lab = b.text ? poPaper(box, b.text, null, S.deep, b.id * 5 + 2) : null;
  if (lab) lab.className += " po-lab";
  var cap = W * .36, px = 0;
  for (var k = 0; k < 8; k++) {
    px = fit(num, W * .74, cap, W * .08, ns);
    if (lab) poFitPaper(lab, W * .8, Math.min(W * .074, px * .36), W * .04);
    if (box.getBoundingClientRect().height <= room || px <= W * .08 + 1) break;
    cap = px * .86;
  }
  poType(ns, S, px);
  var nr = ns.getBoundingClientRect(), br = box.getBoundingClientRect(), sw = Math.max(nr.width * 1.18, nr.height * 1.4), sh = nr.height * 1.5;
  star.style.width = r3(sw) + "px"; star.style.height = r3(sh) + "px";
  star.style.left = r3(nr.left - br.left + nr.width / 2 - sw / 2) + "px"; star.style.top = r3(nr.top - br.top + nr.height / 2 - sh / 2) + "px";
  star.style.clipPath = starburst(18, 40); star.style.background = S.burst;
  place(box, "chest");
  poClear(box, Math.max(0, box.getBoundingClientRect().top - star.getBoundingClientRect().top));
  var count = counter(ns, b, PO_COUNT);
  return function (t) {
    var l = life(t, b.start, b.end, .3, .18); if (!l) { hide(box); return ""; }
    var p = E.backS(l.p), o = clamp(l.t / .08) * l.q, sp = E.out(clamp(l.t / .5));
    show(box, r3(o));
    box.style.transform = "scale(" + r3((.6 + .4 * p) * (1 + (1 - l.q) * .06)) + ")";
    star.style.transform = "rotate(" + r3(-30 * (1 - sp)) + "deg) scale(" + r3(.5 + .5 * sp) + ")";
    return r3(o) + ":" + r3(p) + ":" + r3(sp) + ":" + count(l.t - .1);
  };
}

/* Numbered cards stacking as each item is said (each lands tilted, the other way from the last), the title on a strip. */
function poCards(b) {
  var S = poS(b), W = D.W, items = b.items || [];
  var box = el("div", "po-cards"), title = null;
  if (b.text) { title = poPaper(box, b.text, null, S.deep, b.id * 3 + 1); title.className += " po-ctitle"; }
  var rows = items.map(function (it, i) {
    var c = el("div", "po-card", box), n = el("div", "po-cn", c), tx = el("div", "po-ct", c);
    n.textContent = (i < 9 ? "0" : "") + (i + 1); tx.textContent = it.text;
    c.style.background = S.cards[i % S.cards.length];
    return { e: c, at: it.at, rot: (i % 2 ? 1.5 : -1.5) + (rnd(b.id * 7 + i) - .5) };
  });
  box.style.fontSize = r3(W * .074) + "px";
  fit(box, W * .8, W * .074, W * .036, box);
  fitHeight(box, W * .03);
  place(box, "chest");
  poClear(box, title ? parseFloat(getComputedStyle(title).fontSize) * .5 : 0);
  return function (t) {
    var l = life(t, b.start, b.end, .2, .2); if (!l) { hide(box); return ""; }
    show(box, r3(l.q));
    var key = r3(l.q);
    if (title) { var a0 = E.backS(clamp(l.t / .3)); title.style.opacity = r3(clamp(l.t / .08)); title.style.transform = "translateY(" + r3((1 - a0) * -24 * U) + "px) rotate(-2deg)"; key += ":" + r3(a0); }
    rows.forEach(function (c) {
      var a = clamp((t - c.at + .04) / .26), p = E.backS(a);
      c.e.style.opacity = r3(clamp(a * 4));
      c.e.style.transform = "translateY(" + r3((1 - p) * 70 * U) + "px) rotate(" + r3(c.rot + (1 - p) * 7 * (c.rot < 0 ? -1 : 1)) + "deg)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* A full-screen poster (the speaker hidden, its set alone under it): a small line, a huge headline slammed in, a strip;
   or a figure counting up; or the call to action with a round arrow that nudges. */
function poScene(b) {
  var S = poS(b), W = D.W, H = D.H;
  var sc = el("div", "po-scene"); sc.style.width = W + "px"; sc.style.height = H + "px";
  var stack = el("div", "po-stack", sc); stack.style.left = r3(W * .07) + "px"; stack.style.width = r3(W * .86) + "px";
  var parts = [], count = null;
  if (b.kicker) {
    var k = el("div", "po-kick", stack); el("i", "", k); var ks = el("span", "", k); ks.textContent = b.kicker; el("i", "", k);
    fit(k, W * .8, W * .044, W * .026, k);
    parts.push({ e: k, at: .12, dy: -20 });
  }
  var big = el("div", "po-big", stack), bs = el("span", "", big), px;
  if (b.value) { bs.textContent = b.value; px = fit(big, W * .84, W * .48, W * .16, bs); count = counter(bs, b, PO_COUNT); }
  else px = poLines(big, bs, b.text.toUpperCase(), W * .84, W * (b.icon ? .26 : .42), W * .09, H * (b.icon ? .26 : .34));
  poType(bs, S, px);
  big.style.marginTop = r3(W * .025) + "px";
  parts.push({ e: big, at: .03, slam: true });
  if (b.tail) {
    var tl = poPaper(stack, b.tail, null, S.deep, b.id * 11 + 4);
    poFitPaper(tl, W * .8, W * .084, W * .048);
    tl.style.marginTop = r3(W * .06) + "px";
    parts.push({ e: tl, at: .34, side: true });
  }
  if (b.icon) {
    var go = el("div", "po-go", stack); go.innerHTML = icon(b.icon) || icon("arrow");
    go.style.fontSize = r3(W * .085) + "px"; go.style.marginTop = r3(W * .06) + "px";
    parts.push({ e: go, at: .42, go: true });
  }
  var hh = stack.getBoundingClientRect().height;
  stack.style.top = r3(H * .47 - hh / 2) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .5, .16); if (!l) { hide(sc); return ""; }
    show(sc, r3(l.q));
    var lt = l.t, key = r3(l.q);
    parts.forEach(function (p) {
      var a = clamp((lt - p.at) / (p.slam ? .2 : .3)), e = p.slam ? E.out(a) : E.backS(a), tf;
      p.e.style.opacity = r3(clamp(a * 4));
      if (p.slam) tf = "scale(" + r3(1.45 - .45 * e) + ")";
      else if (p.side) tf = "translateX(" + r3((1 - e) * 140 * U) + "px) rotate(" + r3(-3 + (1 - e) * 8) + "deg)";
      else if (p.go) {
        var nudge = Math.sin(clamp((lt - 1) / .5) * Math.PI) * 12 * U;
        tf = "translateX(" + r3(nudge) + "px) scale(" + r3(.4 + .6 * e) + ")"; key += ":" + r3(nudge);
      } else tf = "translateY(" + r3((1 - e) * p.dy * U) + "px)";
      p.e.style.transform = tf;
      key += ":" + r3(a);
    });
    if (count) key += ":" + count(lt - .1);
    return key;
  };
}

/* A full poster's headline on one to three lines, as big as it fits in maxW x maxH: another line only when that makes it
   clearly bigger. The lines are cut where the longest is shortest. */
function poLines(box, span, text, maxW, maxPx, minPx, maxH) {
  var ws = String(text).split(/\s+/).filter(Boolean), best = null;
  for (var n = 1; n <= Math.min(3, ws.length); n++) {
    var lines = poSplit(ws, n);
    poSetLines(span, lines);
    var px = fit(box, maxW, Math.min(maxPx, maxH / (n * .92)), minPx, span);
    if (!best || px > best.px * 1.18) best = { px: px, lines: lines };
  }
  poSetLines(span, best.lines);
  box.style.fontSize = best.px + "px";
  return best.px;
}
function poSplit(ws, n) {
  var best = null;
  (function go(from, left, acc) {
    if (left === 1) {
      var all = acc.concat([ws.slice(from).join(" ")]), m = Math.max.apply(null, all.map(function (l) { return l.length; }));
      if (!best || m < best.m) best = { m: m, lines: all };
      return;
    }
    for (var i = from + 1; i <= ws.length - left + 1; i++) go(i, left - 1, acc.concat([ws.slice(from, i).join(" ")]));
  })(0, n, []);
  return best.lines;
}
function poSetLines(span, lines) {
  span.textContent = "";
  lines.forEach(function (l, i) { if (i) span.appendChild(document.createElement("br")); span.appendChild(document.createTextNode(l)); });
}

/* ---------- Poster: the sets (one still per poster) ---------- */
function poSet() {
  var v = D.variant || 0, S = PO_SETS[v % PO_SETS.length], g = G.head, W = D.W, H = D.H;
  var svg = svgEl("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H }); root.appendChild(svg);
  svg.style.left = "0"; svg.style.top = "0";
  var defs = svgEl("defs", {}, svg);
  svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: S.bg }, svg);
  var cx = clamp(g.x, W * .2, W * .8), cy = clamp(g.y, H * .1, H * .5);
  var draw = { rays: poRays, rings: poRings, floor: poFloor, sunset: poSunset, dots: poDots, spot: poSpot, field: poField }[S.p];
  draw(svg, defs, S, cx, cy, v);
  poPrint(svg, v);
}
function poGrad(defs, id, stops, x2, y2) {
  var gr = svgEl("linearGradient", { id: id, x1: 0, y1: 0, x2: x2 === undefined ? 0 : x2, y2: y2 === undefined ? 1 : y2 }, defs);
  stops.forEach(function (s) { svgEl("stop", { offset: s[0], "stop-color": s[1], "stop-opacity": s[2] === undefined ? 1 : s[2] }, gr); });
  return "url(#" + id + ")";
}
function poGlow(defs, id, color, o) {
  var gr = svgEl("radialGradient", { id: id }, defs);
  svgEl("stop", { offset: 0, "stop-color": color, "stop-opacity": o }, gr);
  svgEl("stop", { offset: .5, "stop-color": color, "stop-opacity": r3(o * .4) }, gr);
  svgEl("stop", { offset: 1, "stop-color": color, "stop-opacity": 0 }, gr);
  return "url(#" + id + ")";
}
function poRaysPath(cx, cy, n, off) {
  var R = Math.hypot(D.W, D.H) * 1.3, d = "";
  for (var k = 0; k < n; k += 2) {
    var a0 = off + k * 2 * Math.PI / n, a1 = off + (k + 1) * 2 * Math.PI / n;
    d += "M" + r3(cx) + " " + r3(cy) + "L" + r3(cx + Math.cos(a0) * R) + " " + r3(cy + Math.sin(a0) * R) + "L" + r3(cx + Math.cos(a1) * R) + " " + r3(cy + Math.sin(a1) * R) + "Z";
  }
  return d;
}
/* A sunburst from behind the head, a soft light at its centre. */
function poRays(svg, defs, S, cx, cy, v) {
  svgEl("path", { d: poRaysPath(cx, cy, 30, (v * 7 % 12) * Math.PI / 180), fill: S.a }, svg);
  var gr = Math.max(D.W * .45, G.head.w * 1.5);
  svgEl("circle", { cx: r3(cx), cy: r3(cy), r: r3(gr), fill: poGlow(defs, "pr" + v, S.b, .9) }, svg);
}
/* Rings around the head, each a little wider than the one inside it. */
function poRings(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 20, r0 = Math.max(W * .17, G.head.w * .66), rs = [r0], w = W * .05;
  while (rs[rs.length - 1] < R) { rs.push(rs[rs.length - 1] + w); w *= 1.1; }
  for (var i = rs.length - 1; i >= 0; i--) svgEl("circle", { cx: r3(cx), cy: r3(cy), r: r3(rs[i]), fill: i % 2 ? S.b : S.a }, svg);
  svgEl("circle", { cx: r3(cx), cy: r3(cy), r: r3(r0 * .82), fill: S.b }, svg);
}
/* A checkered floor running to a horizon behind the person, a ringed sun sitting on it behind the head, a few stars. */
function poFloor(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, hz = clamp(cy + G.head.w * 1.1, H * .4, H * .56), vx = W / 2, vy = hz - H * .012, bot = H * 1.02, rows = 10, cw = W * .2;
  svgEl("rect", { x: 0, y: 0, width: W, height: hz, fill: poGrad(defs, "pf" + v, [[0, S.bg], [1, S.c]]) }, svg);
  poSparks(svg, S.a === PO_CREAM ? PO_CREAM : POC.gold, v, 0, hz * .8, 7);
  var R = clamp(G.head.w * 1.35, W * .3, W * .46), sy = hz - R * .2;
  svgEl("circle", { cx: r3(cx), cy: r3(sy), r: r3(R * 1.12), fill: "none", stroke: S.d, "stroke-width": r3(5 * U), "stroke-opacity": .75 }, svg);
  svgEl("circle", { cx: r3(cx), cy: r3(sy), r: r3(R), fill: S.d }, svg);
  svgEl("rect", { x: 0, y: r3(hz), width: W, height: r3(H - hz), fill: S.b }, svg);
  var X = function (xb, y) { return vx + (xb - vx) * (y - vy) / (bot - vy); }, ys = [], d = "";
  for (var i = 0; i <= rows; i++) ys.push(hz + (bot - hz) * Math.pow(i / rows, 1.85));
  for (i = 0; i < rows; i++) for (var j = -16; j < 16; j++) {
    if (((i + j) % 2 + 2) % 2) continue;
    var xa = vx + j * cw, xb = xa + cw, y0 = ys[i], y1 = ys[i + 1];
    d += "M" + r3(X(xa, y0)) + " " + r3(y0) + "L" + r3(X(xb, y0)) + " " + r3(y0) + "L" + r3(X(xb, y1)) + " " + r3(y1) + "L" + r3(X(xa, y1)) + " " + r3(y1) + "Z";
  }
  svgEl("path", { d: d, fill: S.a }, svg);
  // Haze where the floor meets the sky, and the horizon line.
  svgEl("rect", { x: 0, y: r3(hz), width: W, height: r3(H * .09), fill: poGrad(defs, "ph" + v, [[0, S.c, .9], [1, S.c, 0]]) }, svg);
  svgEl("rect", { x: 0, y: r3(hz - 2 * U), width: W, height: r3(4 * U), fill: PO_INK }, svg);
}
/* A sun with slits setting behind the head, a dusk sky, and a grid running from the horizon. */
function poSunset(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, R = clamp(G.head.w * 1.3, W * .3, W * .46), sy = cy + R * .1, hz = Math.min(H * .78, sy + R * .64);
  svgEl("rect", { x: 0, y: 0, width: W, height: hz, fill: poGrad(defs, "ps" + v, [[0, S.bg], [.55, S.c], [1, S.d]]) }, svg);
  poSparks(svg, PO_CREAM, v, 0, hz * .55, 9);
  var mask = svgEl("mask", { id: "pm" + v }, defs);
  svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, mask);
  for (var k = 0; k < 7; k++) { var y = sy + R * (.04 + k * .15), h = R * (.022 + k * .016); if (y < hz) svgEl("rect", { x: 0, y: r3(y), width: W, height: r3(h), fill: "#000" }, mask); }
  svgEl("circle", { cx: r3(cx), cy: r3(sy), r: r3(R), fill: poGrad(defs, "pu" + v, [[0, S.a], [1, S.b]]), mask: "url(#pm" + v + ")" }, svg);
  // Below the horizon: the ground, its grid lines running to a point on the horizon.
  svgEl("rect", { x: 0, y: r3(hz), width: W, height: r3(H - hz), fill: poGrad(defs, "pg" + v, [[0, S.c], [1, S.bg]]) }, svg);
  var d = "", vx = cx, bot = H * 1.02, i;
  for (i = -14; i <= 14; i++) d += "M" + r3(vx + i * W * .05) + " " + r3(hz) + "L" + r3(vx + i * W * .34) + " " + r3(bot);
  for (i = 1; i <= 8; i++) { var gy = hz + (bot - hz) * Math.pow(i / 8, 1.9); d += "M0 " + r3(gy) + "H" + W; }
  svgEl("path", { d: d, fill: "none", stroke: S.d, "stroke-width": r3(3 * U), "stroke-opacity": .75 }, svg);
  svgEl("rect", { x: 0, y: r3(hz - 2 * U), width: W, height: r3(4 * U), fill: S.d }, svg);
}
/* Halftone dots from a corner over a band of colour behind the head. */
function poDots(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, flip = v % 2 === 0, y0 = cy + G.head.w * .55;
  svgEl("path", { d: "M0 " + r3(y0 + H * .1) + "L" + W + " " + r3(y0 - H * .1) + "V" + r3(y0 + H * .08) + "L0 " + r3(y0 + H * .28) + "Z", fill: S.b }, svg);
  poHalftone(svg, S.a, 1, flip ? 0 : W, 0, Math.hypot(W, H) * .8, W * .052);
  svgEl("circle", { cx: r3(cx), cy: r3(cy), r: r3(Math.max(W * .2, G.head.w * .72)), fill: "none", stroke: PO_INK, "stroke-width": r3(7 * U), "stroke-opacity": .85 }, svg);
}
function poHalftone(svg, color, alpha, ox, oy, reach, s) {
  var W = D.W, H = D.H, g = svgEl("g", { fill: color, "fill-opacity": alpha }, svg), row = 0;
  for (var y = 0; y < H + s; y += s * .87, row++) for (var x = (row % 2) * s / 2; x < W + s; x += s) {
    var f = 1 - Math.hypot(x - ox, y - oy) / reach;
    if (f <= .06) continue;
    svgEl("circle", { cx: r3(x), cy: r3(y), r: r3(s * .5 * Math.pow(f, 1.15)) }, g);
  }
}
/* A dark stage with folds, a spotlight from above on the person, its pool on the floor, a few glints. */
function poSpot(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, n = 9, fw = W / n;
  var fold = poGrad(defs, "pd" + v, [[0, "#000", .22], [.5, "#fff", .05], [1, "#000", .22]], 1, 0);
  for (var i = 0; i < n; i++) svgEl("rect", { x: r3(i * fw), y: 0, width: r3(fw), height: H, fill: fold }, svg);
  svgEl("rect", { x: 0, y: r3(H * .8), width: W, height: r3(H * .2), fill: poGrad(defs, "pl" + v, [[0, "#000", .1], [1, "#000", .45]]) }, svg);
  var blur = svgEl("filter", { id: "pb" + v, x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
  svgEl("feGaussianBlur", { stdDeviation: r3(16 * U) }, blur);
  var top = W * .06, low = W * .5, fy = H * .86;
  svgEl("path", { d: "M" + r3(cx - top) + " 0L" + r3(cx + top) + " 0L" + r3(cx + low) + " " + r3(fy) + "L" + r3(cx - low) + " " + r3(fy) + "Z", fill: poGrad(defs, "pc" + v, [[0, S.a, .5], [1, S.a, .08]]), filter: "url(#pb" + v + ")" }, svg);
  svgEl("ellipse", { cx: r3(cx), cy: r3(fy), rx: r3(low * 1.05), ry: r3(H * .045), fill: S.a, "fill-opacity": .3, filter: "url(#pb" + v + ")" }, svg);
  poSparks(svg, S.b, v, 0, H * .5, 8);
}
/* The full-screen posters': a flat colour with tone-on-tone rays or rings, in a cream frame with stars at its corners. */
function poField(svg, defs, S, cx, cy, v) {
  var W = D.W, H = D.H, fx = W / 2, fy = H * .47;
  if (v % 2 === 0) svgEl("path", { d: poRaysPath(fx, fy, 40, 0), fill: S.a }, svg);
  else {
    var R = Math.hypot(W, H) * .6, w = W * .045;
    for (var r = R, i = 0; r > 0; r -= w, i++) svgEl("circle", { cx: r3(fx), cy: r3(fy), r: r3(r), fill: i % 2 ? S.bg : S.a }, svg);
  }
  svgEl("circle", { cx: r3(fx), cy: r3(fy), r: r3(W * .55), fill: poGlow(defs, "pz" + v, "#fff", .16) }, svg);
  var m = W * .05, t = H * .07, sw = Math.max(3, 9 * U);
  svgEl("rect", { x: r3(m), y: r3(t), width: r3(W - 2 * m), height: r3(H - 2 * t), fill: "none", stroke: S.b, "stroke-width": r3(sw) }, svg);
  svgEl("rect", { x: r3(m + sw * 2.2), y: r3(t + sw * 2.2), width: r3(W - 2 * m - sw * 4.4), height: r3(H - 2 * t - sw * 4.4), fill: "none", stroke: S.b, "stroke-width": r3(sw * .35) }, svg);
  [[m, t], [W - m, t], [m, H - t], [W - m, H - t]].forEach(function (p) { poStar(svg, p[0], p[1], 26 * U, S.b); });
}
/* A four-point glint. */
function poStar(svg, x, y, r, color) {
  var k = r * .2;
  svgEl("path", { d: "M" + r3(x) + " " + r3(y - r) + "Q" + r3(x + k) + " " + r3(y - k) + " " + r3(x + r) + " " + r3(y) + "Q" + r3(x + k) + " " + r3(y + k) + " " + r3(x) + " " + r3(y + r) + "Q" + r3(x - k) + " " + r3(y + k) + " " + r3(x - r) + " " + r3(y) + "Q" + r3(x - k) + " " + r3(y - k) + " " + r3(x) + " " + r3(y - r) + "Z", fill: color }, svg);
}
/* A few glints scattered in a band of the frame, away from the head. */
function poSparks(svg, color, v, y0, y1, n) {
  var g = G.head;
  for (var i = 0; i < n; i++) {
    var x = (.04 + rnd(v * 13 + i * 3) * .92) * D.W, y = y0 + rnd(v * 29 + i * 7) * (y1 - y0);
    if (Math.abs(x - g.x) < g.w * .75 && y > g.top - g.w * .3) continue;
    poStar(svg, x, y, (7 + rnd(v + i * 5) * 13) * U, color);
  }
}
/* Print: an ink halftone fading in from one bottom corner, as an old poster's shading. */
function poPrint(svg, v) {
  poHalftone(svg, PO_INK, .13, v % 2 ? D.W : 0, D.H, D.W * .62, D.W * .028);
}
`;

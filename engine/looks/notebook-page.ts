/**
 * Notebook's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, fitLines, counter, svgEl, show, hide...). Pure: no Node imports. The footage card itself
 * is FFmpeg's (look.ts cardGraph); every beat says where it is on the page (beat.page, engine/looks/notebook.ts).
 *
 *  set     the paper: warm cream with a soft light, a faint dot grid (or squares), paper fibres; FFmpeg adds grain
 *  say     the words said, built word by word beside the card: the lead-in small and grey, the rest big and black, the
 *          key word in a terracotta italic serif, underlined or circled by hand, or highlighted yellow
 *  title   the hook, built the same way, its key word circled
 *  big     a key word huge across the page, swiped with a yellow highlighter, a few strokes drawn by it
 *  chip    a paper tag by the card, a drawn arrow to the speaker, a circle drawn around them in the card
 *  search  a search bar typing the question, results loading under it
 *  number  a figure in the serif counting up, circled when it lands, its label under it
 *  chart   a line drawn by hand up (or down) to the value, which counts with it
 *  list    numbered paper cards stacked one under the other, each landing as it's said
 *  versus  two cards side by side, "vs" circled between them
 *  crowd   ten little drawn people, one circled and highlighted, with the count
 *  heading a full page of type (the card is off the page): a grey line, a huge line highlighted, a serif line
 *  cta     the end page: the ask, its key word underlined, an arrow drawn to the buttons
 *
 * Every frame is computed from t (no clocks); what's still returns the same key, so the capture reuses the frame.
 */

export const NOTEBOOK_CSS = String.raw`
/* Notebook */
.nb-paper,.nb-grid,.nb-fib{left:0;top:0;width:100%;height:100%}
.nb-type{color:#17140F;font-family:'Poppins','Noto Sans Devanagari';text-align:left}
.nb-type .nb-kick{font-weight:700;color:#A0978A;letter-spacing:-.012em;line-height:1.14;margin-bottom:.32em}
.nb-type .nb-big{font-weight:800;letter-spacing:-.032em;line-height:1.02;position:relative}
.nb-w{display:inline-block;white-space:nowrap;position:relative;z-index:1}
.nb-acc{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;color:#C4552F;letter-spacing:-.01em;font-size:1.13em;line-height:.88;padding:0 .04em}
.nb-hlr{position:absolute;z-index:0;border-radius:.12em .3em .16em .28em;background:rgba(255,211,61,.86);transform-origin:0 50%}
.nb-ink{position:absolute;left:0;top:0;overflow:visible}
.nb-ink path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.nb-tag{display:flex;align-items:center;gap:.42em;padding:.5em .78em .54em;border-radius:.42em;background:#FFFDF8;color:#17140F;font-family:'Poppins','Noto Sans Devanagari';font-weight:700;line-height:1.14;letter-spacing:-.015em;box-shadow:0 .1em .16em rgba(70,50,25,.12),0 .35em .9em rgba(70,50,25,.16)}
.nb-tag .tx{max-width:100%}
.nb-tag .nb-it{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;color:#C4552F;font-size:1.16em;letter-spacing:0}
.nb-badge{flex:none;width:1.5em;height:1.5em;border-radius:50%;background:#C4552F;color:#FFFDF8;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.95em;line-height:1}
.nb-bar{display:flex;align-items:center;gap:.55em;padding:0 .9em 0 .75em;border-radius:999px;background:#FFFDF8;color:#2A2520;font-family:'Poppins','Noto Sans Devanagari';font-weight:600;white-space:nowrap;box-shadow:0 0 0 .06em rgba(120,100,70,.18),0 .25em .8em rgba(70,50,25,.16)}
.nb-bar .mg{flex:none;width:1.15em;height:1.15em}
.nb-bar .q{overflow:hidden;white-space:nowrap;flex:1}
.nb-bar .car{display:inline-block;width:.09em;height:1.05em;margin-left:.04em;vertical-align:-.16em;background:#C4552F}
.nb-res{position:absolute;border-radius:.6em;background:rgba(160,140,110,.16)}
.nb-num{display:flex;flex-direction:column;align-items:flex-start;color:#17140F}
.nb-num .v{font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;color:#C4552F;line-height:.92;white-space:nowrap;letter-spacing:-.02em;padding:0 .08em}
.nb-num .l{font-family:'Poppins','Noto Sans Devanagari';font-weight:800;letter-spacing:-.02em;line-height:1.05;margin-top:.15em}
.nb-label{font-family:'Poppins','Noto Sans Devanagari';font-weight:700;color:#A0978A;letter-spacing:-.012em;line-height:1.15;white-space:nowrap}
.nb-card{position:absolute;display:flex;align-items:center;gap:.5em;padding:.42em .8em .46em .55em;border-radius:.32em;background:#FFFDF8;color:#17140F;font-family:'Poppins','Noto Sans Devanagari';font-weight:800;letter-spacing:-.025em;line-height:1.08;box-shadow:0 .06em .12em rgba(70,50,25,.12),0 .3em .8em rgba(70,50,25,.15)}
.nb-card .n{flex:none;min-width:1.15em;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;color:#C4552F;font-size:1.45em;line-height:.8;text-align:center}
.nb-card .tx{white-space:nowrap}
.nb-vs{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;padding:.6em .5em;border-radius:.36em;background:#FFFDF8;color:#17140F;font-family:'Poppins','Noto Sans Devanagari';font-weight:800;letter-spacing:-.025em;line-height:1.08;box-shadow:0 .06em .12em rgba(70,50,25,.12),0 .3em .8em rgba(70,50,25,.15)}
.nb-vsw{position:absolute;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;color:#C4552F;line-height:1;text-align:center}
.nb-cnt{position:absolute;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;color:#C4552F;line-height:.95;white-space:nowrap}
`;


export const NOTEBOOK_JS = String.raw`
/* ---------- Notebook ---------- */
var NB_INK = "#17140F", NB_TERRA = "#C4552F";
function nbPage(b) { return b.page || { layout: "page", card: null, area: { x: .065, y: .12, w: .87, h: .68 }, side: { x: .065, y: .7, w: .87, h: .1 } }; }
function nbPx(bx) { return { x: bx.x * D.W, y: bx.y * D.H, w: bx.w * D.W, h: bx.h * D.H }; }
function nbCard(P) { var c = P.card; return c ? { x: c.x * D.W, y: c.y * D.H, w: c.w * D.W, h: c.h * D.H, a: c.a } : null; }
/* Layouts with the card above or below: what's on the page is centred under (or over) it. */
function nbMid(P) { return P.layout === "top" || P.layout === "bottom" || P.layout === "centre"; }
/* A layer for drawn marks over the whole frame (its paths give the drawing's rows). */
function nbInk() { var s = svgEl("svg", { width: D.W, height: D.H, "class": "nb-ink" }); root.appendChild(s); return s; }
function nbStroke(svg, d, color, width) { var p = svgEl("path", { d: d, stroke: color, "stroke-width": r3(width) }, svg); var len = p.getTotalLength(); p.style.strokeDasharray = r3(len + 1) + " " + r3(len + 2); p.style.strokeDashoffset = r3(len + 1); return { p: p, len: len + 1 }; }
function nbDraw(s, d) { s.p.style.strokeDashoffset = r3(s.len * (1 - clamp(d))); }
/* A loop drawn by hand around (cx, cy): once round and a little past where it started, wobbling, as a pen goes. */
function nbLoop(cx, cy, rx, ry, seed) {
  var pts = [], a0 = -2.25 + rnd(seed) * .4, n = 40, turn = Math.PI * 2 + .55;
  for (var i = 0; i <= n; i++) {
    var k = i / n, a = a0 + turn * k, wob = 1 + .045 * Math.sin(a * 2 + seed) + .03 * Math.sin(a * 3.3 + seed * 2), grow = 1 + .07 * k;
    pts.push([cx + Math.cos(a) * rx * wob * grow, cy + Math.sin(a) * ry * wob * grow]);
  }
  return "M" + pts.map(function (p) { return r3(p[0]) + " " + r3(p[1]); }).join(" L");
}
/* A loop that stays on the page: narrowed where it would run past an edge. */
function nbRing(cx, cy, rx, ry, seed) { var m = 10 * U; rx = Math.max(8 * U, Math.min(rx, (cx - m) / 1.12, (D.W - m - cx) / 1.12)); return nbLoop(cx, cy, rx, ry, seed); }
/* An underline drawn by hand under x0..x1 at y: a light curve with a flick up at its end. */
function nbUnder(x0, x1, y, seed) {
  var w = x1 - x0, sag = w * (.025 + rnd(seed) * .02);
  return "M" + r3(x0) + " " + r3(y - sag * .4) + " Q" + r3(x0 + w * .55) + " " + r3(y + sag) + " " + r3(x1) + " " + r3(y - sag * .9) + " Q" + r3(x1 + w * .04) + " " + r3(y - sag * 1.6) + " " + r3(x1 + w * .06) + " " + r3(y - sag * 3.2);
}
/* An arrow drawn by hand from (x0, y0) to (x1, y1), bowed to one side, with an open head. */
function nbArrow(svg, x0, y0, x1, y1, bow, color, width) {
  var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  var cx = (x0 + x1) / 2 + nx * L * bow, cy = (y0 + y1) / 2 + ny * L * bow;
  var line = nbStroke(svg, "M" + r3(x0) + " " + r3(y0) + " Q" + r3(cx) + " " + r3(cy) + " " + r3(x1) + " " + r3(y1), color, width);
  var a = Math.atan2(y1 - cy, x1 - cx), hl = Math.max(16 * U, Math.min(36 * U, L * .2));
  var head = nbStroke(svg, "M" + r3(x1 + Math.cos(a + 2.6) * hl) + " " + r3(y1 + Math.sin(a + 2.6) * hl) + " L" + r3(x1) + " " + r3(y1) + " L" + r3(x1 + Math.cos(a - 2.5) * hl) + " " + r3(y1 + Math.sin(a - 2.5) * hl), color, width);
  return function (d) { nbDraw(line, d / .78); nbDraw(head, (d - .78) / .22); };
}
/* Where the speaker's face is on the page: the head while the beat is up (b.head, else D.head, in the frame), through
   the window of the frame the card shows (page.crop), turned with the card. Null when the card doesn't show it. The
   face's middle is most of a head's width under the head's top (the hair or headscarf's). */
function nbFace(P, b) {
  var c = P.card, cr = P.crop, h = (b && b.head) || D.head; if (!c || !cr || !h) return null;
  var W = D.W, H = D.H, hw = h.w * W;
  var top = (h.top !== undefined && h.top !== null ? h.top : h.y - h.w * W * .62 / H) * H;
  var u = (h.x * W - cr.x * W) / (cr.w * W), v = (top + hw * .86 - cr.y * H) / (cr.h * H);
  if (u < .1 || u > .9 || v < .1 || v > .82) return null;
  var cw = c.w * W, ch = c.h * H, s = cw / (cr.w * W), a = c.a * Math.PI / 180, lx = (u - .5) * cw, ly = (v - .5) * ch;
  return { x: c.x * W + lx * Math.cos(a) - ly * Math.sin(a), y: c.y * H + lx * Math.sin(a) + ly * Math.cos(a), rx: Math.min(cw * .4, hw * s * .44), ry: Math.min(ch * .36, hw * s * .58) };
}

function notebook(b) {
  switch (b.kind) {
    case "say": case "title": return nbType(b);
    case "big": return nbWord(b);
    case "chip": return nbLabel(b);
    case "search": return nbSearch(b);
    case "number": return nbCounter(b);
    case "chart": return nbChart(b);
    case "list": return nbStack(b);
    case "versus": return nbVersus(b);
    case "crowd": return nbCrowd(b);
    case "heading": return nbFull(b);
    case "cta": return nbEnd(b);
  }
  return null;
}

/* Where a block goes in its room (sets its top, returns it): beside the card, level with it; under or over the card,
   k of the free room away from it (0: next to it); on a full page, a little above the middle. */
function nbPlace(e, P, A, h, k) {
  var c = nbCard(P), L = P.layout, free = Math.max(0, A.h - h), y;
  k = k || 0;
  if ((L === "right" || L === "left") && c) y = c.y - h / 2;
  else if (L === "top" || L === "centre") y = A.y + free * k;
  else if (L === "bottom") y = A.y + free * (1 - k);
  else y = A.y + free * .42;
  y = clamp(y, A.y, A.y + free);
  if (e) e.style.top = r3(y) + "px";
  return y;
}
/* The largest size (px) at which the block fits its room: every word on the width, the lines within the height. */
function nbFit(box, big, kick, A, maxPx, minPx, lines) {
  var ok = function (px) {
    big.style.fontSize = px + "px";
    if (kick) kick.style.fontSize = r3(Math.max(minPx * .62, Math.min(px * .44, D.W * .052))) + "px";
    var ws = big.querySelectorAll(".nb-w");
    for (var i = 0; i < ws.length; i++) if (ws[i].getBoundingClientRect().width > A.w + 1) return false;
    if (kick && kick.getBoundingClientRect().height > (parseFloat(kick.style.fontSize) * 1.15) * 3 + 2) return false;
    return box.getBoundingClientRect().height <= A.h + 1 && big.getBoundingClientRect().height <= px * 1.02 * lines + px * .3;
  };
  if (ok(maxPx)) return maxPx;
  var lo = minPx, hi = maxPx;
  for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  ok(lo); return lo;
}
/* Moves a left-aligned block of type so it sits in the middle of the room's width (its lines stay left-aligned). */
function nbCentre(box, A) {
  var o = box.getBoundingClientRect(), right = 0, ws = box.querySelectorAll(".nb-w");
  for (var i = 0; i < ws.length; i++) right = Math.max(right, ws[i].getBoundingClientRect().right - o.left);
  if (right > 0 && right < A.w) box.style.left = r3(A.x + (A.w - right) / 2) + "px";
}
/* A word's box inside an element (offset from it, unaffected by transforms). */
function nbRect(w, e) { var r = w.getBoundingClientRect(), o = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
/* A heading over a graphic: grey, like the words that lead into a line. */
function nbHead(text, A, P) {
  if (!text) return null;
  var e = el("div", "nb-label"); e.textContent = text; e.style.left = r3(A.x) + "px"; e.style.width = r3(A.w) + "px";
  e.style.whiteSpace = "normal"; e.style.textAlign = nbMid(P) ? "center" : "left";
  fitLines(e, e, 2, A.w, D.W * .06, D.W * .035);
  return e;
}

/* The words said, built one by one: the lead-in small and grey, the rest big; the key word in the serif with its mark. */
function nbType(b) {
  var P = nbPage(b), A = nbPx(P.area), side = P.layout === "right" || P.layout === "left", mid = nbMid(P);
  var items = b.items || [], nk = b.kicker ? b.kicker.split(/\s+/).length : 0, mark = b.kind === "title" ? "circle" : (b.value || "plain");
  var box = el("div", "nb-type"); box.style.left = r3(A.x) + "px"; box.style.width = r3(A.w) + "px"; box.style.textAlign = mid ? "center" : "left";
  var kick = nk ? el("div", "nb-kick", box) : null, big = el("div", "nb-big", box);
  var ws = [], keyW = null;
  items.forEach(function (it, i) {
    var inKick = i < nk, parent = inKick ? kick : big;
    if (parent.childNodes.length) parent.appendChild(document.createTextNode(" "));
    var isKey = Boolean(it.key) && !inKick;
    var w = el("span", "nb-w" + (isKey && mark !== "highlight" ? " nb-acc" : ""), parent); w.textContent = it.text;
    var o = { e: w, at: it.at };
    ws.push(o); if (isKey) keyW = o;
  });
  var px = nbFit(box, big, kick, A, D.W * (side ? .11 : b.kind === "title" ? .13 : .125), D.W * .045, side ? 5 : 3);
  var bh = box.getBoundingClientRect().height;
  var top = nbPlace(box, P, A, bh, 0);
  // The key word's mark, drawn once it's in.
  var ink = null, hl = null, drawMark = null;
  if (keyW && mark !== "plain") {
    var r = nbRect(keyW.e, box), x0 = A.x + r.x, y0 = top + r.y;
    if (mark === "highlight") {
      hl = el("div", "nb-hlr", big);
      var br = nbRect(keyW.e, big);
      hl.style.left = r3(br.x - px * .08) + "px"; hl.style.top = r3(br.y + br.h * .34) + "px"; hl.style.width = r3(br.w + px * .16) + "px"; hl.style.height = r3(br.h * .6) + "px";
      hl.style.transform = "rotate(-1.2deg) scaleX(0)";
    } else {
      ink = nbInk();
      if (mark === "underline") {
        var s = nbStroke(ink, nbUnder(x0 + px * .02, x0 + r.w - px * .02, y0 + r.h * .93, b.id + 1), NB_TERRA, Math.max(3, px * .055));
        drawMark = function (d) { nbDraw(s, d); };
      } else {
        var lp = nbStroke(ink, nbRing(x0 + r.w / 2, y0 + r.h * .52, r.w / 2 + px * .1, r.h * .46 + px * .04, b.id + 3), NB_INK, Math.max(3, px * .042));
        drawMark = function (d) { nbDraw(lp, d); };
      }
      hide(ink);
    }
  }
  var markAt = keyW ? keyW.at + .12 : 0, markDur = mark === "circle" ? .45 : mark === "underline" ? .3 : .26;
  return function (t) {
    var l = life(t, b.start, b.end, .01, .18); if (!l) { hide(box); if (ink) hide(ink); return ""; }
    var o = r3(l.q), dy = (1 - l.q) * -14 * U;
    show(box, o); box.style.transform = "translateY(" + r3(dy) + "px)";
    var key = o + "";
    ws.forEach(function (w) {
      var a = E.out(clamp((t - w.at + .05) / .16));
      w.e.style.opacity = r3(a); w.e.style.transform = "translateY(" + r3((1 - a) * px * .14) + "px)";
      key += ":" + r3(a);
    });
    if (keyW) {
      var m = E.inOut(clamp((t - markAt) / markDur));
      if (hl) hl.style.transform = "rotate(-1.2deg) scaleX(" + r3(m) + ")";
      if (ink) { if (m > 0) { show(ink, o); ink.style.transform = "translateY(" + r3(dy) + "px)"; drawMark(m); } else hide(ink); }
      key += ":m" + r3(m);
    }
    return key;
  };
}

/* A key word huge across the room, a yellow highlighter swiped under it, a few strokes drawn off its corner. */
function nbWord(b) {
  var P = nbPage(b), A = nbPx(P.area), mid = nbMid(P) || P.layout === "page";
  var box = el("div", "nb-type"); box.style.left = r3(A.x) + "px"; box.style.width = r3(A.w) + "px"; box.style.textAlign = mid ? "center" : "left";
  var big = el("div", "nb-big", box), parts = String(b.text).split(/\s+/).filter(Boolean), ws = [];
  parts.forEach(function (p, i) { if (i) big.appendChild(document.createTextNode(" ")); var w = el("span", "nb-w", big); w.textContent = p; ws.push(w); });
  var px = nbFit(box, big, null, { x: A.x, y: A.y, w: A.w * .84, h: A.h }, D.W * .24, D.W * .07, 2);
  var bh = box.getBoundingClientRect().height, top = nbPlace(box, P, A, bh, .4);
  var last = ws[ws.length - 1], r = nbRect(last, big), f = nbRect(ws[0], big);
  var hl = el("div", "nb-hlr", big);
  hl.style.left = r3(r.x - px * .06) + "px"; hl.style.top = r3(r.y + r.h * .38) + "px"; hl.style.width = r3(r.w + px * .14) + "px"; hl.style.height = r3(r.h * .5) + "px";
  // Three strokes off the corner with more room (up and out), short enough to stay on the page.
  var ink = nbInk(), m = 12 * U, rightX = A.x + r.x + r.w, leftX = A.x + f.x, y0 = top + Math.min(r.y, f.y) + r.h * .16;
  var toRight = D.W - m - rightX >= leftX - m, room = toRight ? D.W - m - rightX : leftX - m;
  var sl = Math.max(px * .1, Math.min(px * .26, room - px * .1)), strokes = [];
  [-1.15, -.7, -.25].forEach(function (a) {
    var ca = Math.cos(a) * (toRight ? 1 : -1), sa = Math.sin(a), ox = toRight ? rightX + px * .05 : leftX - px * .05;
    strokes.push(nbStroke(ink, "M" + r3(ox + ca * px * .1) + " " + r3(y0 + sa * px * .1) + " L" + r3(ox + ca * (px * .1 + sl)) + " " + r3(y0 + sa * (px * .1 + sl)), NB_TERRA, Math.max(3, px * .045)));
  });
  hide(ink);
  var rot = -1.5 + rnd(b.id) * .8;
  ink.style.transformOrigin = r3(A.x + A.w / 2) + "px " + r3(top + bh / 2) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .2, .2); if (!l) { hide(box); hide(ink); return ""; }
    var o = r3(l.q);
    show(box, o); box.style.transform = "rotate(" + r3(rot) + "deg) translateY(" + r3((1 - l.q) * -14 * U) + "px)";
    var key = o + "";
    ws.forEach(function (w, i) {
      var a = E.out(clamp((l.t - i * .08) / .2));
      w.style.opacity = r3(a); w.style.transform = "scale(" + r3(1.12 - .12 * a) + ")";
      key += ":" + r3(a);
    });
    var mk = E.inOut(clamp((l.t - .15) / .3)), s = clamp((l.t - .45) / .3);
    hl.style.transform = "rotate(-1deg) scaleX(" + r3(mk) + ")";
    if (s > 0) { show(ink, o); ink.style.transform = box.style.transform; strokes.forEach(function (st, i) { nbDraw(st, s * 3 - i); }); } else hide(ink);
    return key + ":" + r3(mk) + ":" + r3(s);
  };
}

/* A paper tag by the card (under it beside the type; on its lower part when it's above or below the type), a drawn
   arrow from it to the speaker, a circle drawn around them in the card. */
function nbLabel(b) {
  var P = nbPage(b), S = nbPx(P.side), c = nbCard(P), onCard = P.layout === "top" || P.layout === "bottom";
  var e = el("div", "nb-tag");
  if (b.value) el("div", "nb-badge", e).textContent = b.value;
  var tx = el("div", "tx", e); words(tx, b.text, b.accent, "nb-it");
  tx.style.maxWidth = r3(S.w * .86) + "px";
  fitLines(e, tx, 2, S.w * (onCard ? .9 : 1), D.W * .05, D.W * .03);
  var r = e.getBoundingClientRect(), cx = c ? c.x : S.x + S.w / 2;
  var x = clamp(cx - r.width / 2, D.W * .04, D.W * .96 - r.width), y;
  if (onCard) y = S.y + (S.h - r.height) / 2;
  else y = S.y + Math.max(0, Math.min(S.h - r.height, D.H * .035));
  e.style.left = r3(x) + "px"; e.style.top = r3(y) + "px";
  var rot = (rnd(b.id + 7) - .5) * 4;
  var face = nbFace(P, b), ink = nbInk(), loop = null, arrow = null;
  var tx0 = x + r.width / 2, ty0 = y + r.height / 2;
  var aim = face || (c ? { x: c.x, y: c.y - c.h * .15, rx: c.w * .28, ry: c.h * .22 } : null);
  if (face) loop = nbStroke(ink, nbLoop(face.x, face.y, face.rx, face.ry, b.id + 11), NB_TERRA, Math.max(3, 7 * U));
  if (aim) {
    // From the tag's edge facing the speaker to just outside the circle.
    var dx = aim.x - tx0, dy = aim.y - ty0, d = Math.hypot(dx, dy) || 1;
    var ex = Math.abs(dx) * r.height > Math.abs(dy) * r.width ? r.width / 2 / Math.abs(dx) : r.height / 2 / Math.abs(dy);
    var sx = tx0 + dx * Math.min(1, ex) + dx / d * 12 * U, sy = ty0 + dy * Math.min(1, ex) + dy / d * 12 * U;
    var k = 1 - (Math.max(aim.rx, aim.ry) * 1.06 + 12 * U) / d;
    if (k * d - Math.hypot(sx - tx0, sy - ty0) > 80 * U) arrow = nbArrow(ink, sx, sy, tx0 + dx * k, ty0 + dy * k, (dx > 0 ? -1 : 1) * .2, NB_INK, Math.max(3, 6 * U));
  }
  hide(ink);
  return function (t) {
    var l = life(t, b.start, b.end, .35, .22); if (!l) { hide(e); hide(ink); return ""; }
    var p = E.backS(l.p), o = r3(clamp(l.p * 2) * l.q);
    show(e, o); e.style.transform = "translateY(" + r3((1 - p) * -22 * U + (1 - l.q) * 10 * U) + "px) rotate(" + r3(rot) + "deg)";
    var a = clamp((l.t - .3) / .32), lp = E.inOut(clamp((l.t - .55) / .45));
    if (a > 0 || lp > 0) { show(ink, o); if (arrow) arrow(E.out(a)); if (loop) nbDraw(loop, lp); } else hide(ink);
    return o + ":" + r3(p) + ":" + r3(a) + ":" + r3(lp);
  };
}

/* A search bar that types the question, then results loading under it. */
function nbSearch(b) {
  var P = nbPage(b), A = nbPx(P.area), text = String(b.text);
  var e = el("div", "nb-bar"), fs = D.W * .046, bw = Math.min(A.w, D.W * .88);
  e.style.fontSize = r3(fs) + "px"; e.style.height = r3(fs * 2.3) + "px"; e.style.width = r3(bw) + "px";
  var mg = el("div", "mg", e); mg.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="' + NB_INK + '" stroke-width="2.4"/><path d="M15.5 15.5L21 21" stroke="' + NB_INK + '" stroke-width="2.6" stroke-linecap="round"/></svg>';
  var q = el("div", "q", e), qt = el("span", "", q), car = el("span", "car", q);
  qt.textContent = text;
  if (qt.getBoundingClientRect().width > q.getBoundingClientRect().width) fit(e, bw, fs, D.W * .028, qt);
  qt.textContent = "";
  var x = A.x + (A.w - bw) / 2, bh = e.getBoundingClientRect().height, rows = [], gap = D.H * .042;
  var y = nbPlace(e, P, A, Math.min(A.h, bh + D.H * .022 + 3 * gap), .2);
  e.style.left = r3(x) + "px";
  for (var i = 0; i < 3; i++) {
    var ry = y + bh + D.H * .022 + i * gap;
    if (ry + D.H * .022 > A.y + A.h + D.H * .02) continue;
    var rr = el("div", "nb-res"); rr.style.left = r3(x + D.W * .03) + "px"; rr.style.top = r3(ry) + "px";
    rr.style.height = r3(D.H * .022) + "px"; rr.style.width = r3((bw - D.W * .06) * (.92 - i * .2 - rnd(b.id + i) * .1)) + "px";
    rows.push(rr); hide(rr);
  }
  var T = Math.max(.3, Math.min(1.5, .2 + text.length * .045) - .1);
  return function (t) {
    var l = life(t, b.start, b.end, .3, .22); if (!l) { hide(e); rows.forEach(hide); return ""; }
    var p = E.out(l.p), o = r3(p * l.q);
    show(e, o); e.style.transform = "translateY(" + r3((1 - p) * 26 * U) + "px)";
    var n = Math.round(clamp((l.t - .25) / T) * text.length), done = l.t - .25 >= T;
    qt.textContent = text.slice(0, n);
    var blink = done ? (Math.floor((l.t - .25 - T) / .45) % 2 === 0 ? 1 : 0) : 1;
    car.style.opacity = blink;
    var key = o + ":" + n + ":" + blink;
    rows.forEach(function (rr, i) { var a = E.out(clamp((l.t - .25 - T - .15 - i * .12) / .3)); if (a > 0) { show(rr, r3(a * l.q)); rr.style.transform = "translateY(" + r3((1 - a) * 10 * U) + "px)"; } else hide(rr); key += ":" + r3(a); });
    return key;
  };
}

/* A figure in the serif counting up, circled when it lands; its label under it. */
function nbCounter(b) {
  var P = nbPage(b), A = nbPx(P.area), mid = nbMid(P);
  var e = el("div", "nb-num"); e.style.left = r3(A.x) + "px"; e.style.width = r3(A.w) + "px";
  if (mid) { e.style.alignItems = "center"; e.style.textAlign = "center"; }
  var v = el("div", "v", e), vs = el("span", "", v); vs.textContent = b.value;
  var lab = b.text ? el("div", "l", e) : null; if (lab) lab.textContent = b.text;
  var px = fit(v, A.w * .8, D.W * .34, D.W * .1, vs);
  if (lab) { lab.style.maxWidth = r3(A.w) + "px"; fitLines(lab, lab, 2, A.w, Math.min(D.W * .075, px * .34), D.W * .04); }
  while (e.getBoundingClientRect().height > A.h && px > D.W * .08) { px *= .9; v.style.fontSize = r3(px) + "px"; }
  vs.style.display = "inline-block"; vs.style.minWidth = r3(vs.getBoundingClientRect().width) + "px";
  var top = nbPlace(e, P, A, e.getBoundingClientRect().height, .15);
  var r = nbRect(vs, e), ink = nbInk();
  var ring = nbStroke(ink, nbRing(A.x + r.x + r.w / 2, top + r.y + r.h * .55, r.w / 2 + px * .14, r.h * .5 + px * .02, b.id + 5), NB_INK, Math.max(3, px * .03));
  hide(ink);
  var count = counter(vs, b, .8);
  return function (t) {
    var l = life(t, b.start, b.end, .3, .22); if (!l) { hide(e); hide(ink); return ""; }
    var p = E.out(l.p), o = r3(p * l.q);
    show(e, o); e.style.transform = "translateY(" + r3((1 - p) * 24 * U + (1 - l.q) * -12 * U) + "px)";
    var c = E.inOut(clamp((l.t - .85) / .45));
    if (c > 0) { show(ink, o); ink.style.transform = e.style.transform; nbDraw(ring, c); } else hide(ink);
    return o + ":" + count(l.t) + ":" + r3(c);
  };
}

/* A chart drawn by hand: two axes, a line through a few points up (or down) to the value, which counts with it. */
function nbChart(b) {
  var P = nbPage(b), A = nbPx(P.area), down = /^[-−]/.test(String(b.value));
  var lab = nbHead(b.text, A, P);
  var lh = lab ? lab.getBoundingClientRect().height + D.H * .014 : 0;
  var ph = Math.min(A.h - lh, D.H * .26, A.w * .62), pw = A.w;
  var top = nbPlace(lab, P, A, lh + ph, .2), y0 = top + lh, x0 = A.x;
  var ink = nbInk(), sw = Math.max(3, 5 * U);
  var ax = nbStroke(ink, "M" + r3(x0 + 4 * U) + " " + r3(y0 + 6 * U) + " Q" + r3(x0 + 1 * U) + " " + r3(y0 + ph * .5) + " " + r3(x0 + 3 * U) + " " + r3(y0 + ph) + " L" + r3(x0 + pw * .5) + " " + r3(y0 + ph + 3 * U) + " L" + r3(x0 + pw) + " " + r3(y0 + ph - 2 * U), NB_INK, sw);
  var shape = [.06, .17, .13, .36, .55, 1], n = shape.length, pts = [];
  for (var i = 0; i < n; i++) {
    var k = i / (n - 1), v = down ? 1 - shape[i] * .9 : shape[i];
    pts.push([x0 + pw * (.07 + .76 * k), y0 + ph * (.88 - .74 * v)]);
  }
  // A smooth line through the points (Catmull-Rom, as cubic curves).
  var d = "M" + r3(pts[0][0]) + " " + r3(pts[0][1]);
  for (var j = 0; j < n - 1; j++) {
    var p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(n - 1, j + 2)];
    d += " C" + r3(p1[0] + (p2[0] - p0[0]) / 6) + " " + r3(p1[1] + (p2[1] - p0[1]) / 6) + " " + r3(p2[0] - (p3[0] - p1[0]) / 6) + " " + r3(p2[1] - (p3[1] - p1[1]) / 6) + " " + r3(p2[0]) + " " + r3(p2[1]);
  }
  var line = nbStroke(ink, d, NB_TERRA, Math.max(4, 8 * U));
  var dots = pts.map(function (p, i) { return svgEl("circle", { cx: r3(p[0]), cy: r3(p[1]), r: r3((i === n - 1 ? 13 : 7) * U), fill: i === n - 1 ? NB_TERRA : "#FFFDF8", stroke: NB_TERRA, "stroke-width": r3(4 * U) }, ink); });
  var val = el("div", "nb-cnt"), vs = el("span", "", val); vs.textContent = b.value;
  fit(val, pw * .5, Math.min(D.W * .17, ph * .42), D.W * .06, vs);
  vs.style.display = "inline-block"; vs.style.minWidth = r3(vs.getBoundingClientRect().width) + "px";
  var vr = val.getBoundingClientRect();
  val.style.left = r3(down ? x0 + pw - vr.width - pw * .04 : x0 + pw * .07) + "px"; val.style.top = r3(y0 - vr.height * .06) + "px";
  var count = counter(vs, b, 1.1);
  hide(ink); hide(val); if (lab) hide(lab);
  return function (t) {
    var l = life(t, b.start, b.end, .3, .22); if (!l) { hide(ink); hide(val); if (lab) hide(lab); return ""; }
    var o = r3(clamp(l.p * 1.5) * l.q);
    show(ink, o); if (lab) show(lab, o);
    var a = E.inOut(clamp(l.t / .35)), g = E.inOut(clamp((l.t - .25) / 1.1));
    nbDraw(ax, a); nbDraw(line, g);
    dots.forEach(function (dt, i) { dt.style.opacity = r3(clamp((g - i / (n - 1)) * 12 + 1)); });
    var vo = clamp((l.t - .3) / .25); if (vo > 0) { show(val, r3(vo * l.q)); } else hide(val);
    return o + ":" + r3(a) + ":" + r3(g) + ":" + count(Math.max(0, l.t - .25));
  };
}

/* Numbered paper cards stacked one under the other, each landing as it's said. */
function nbStack(b) {
  var P = nbPage(b), A = nbPx(P.area), items = b.items || [], mid = nbMid(P);
  var lab = nbHead(b.text, A, P);
  var cards = items.map(function (it, i) {
    var c = el("div", "nb-card"); el("div", "n", c).textContent = String(i + 1); el("div", "tx", c).textContent = it.text;
    return { e: c, at: it.at, rot: (i % 2 ? 1 : -1) * (.6 + rnd(b.id + i) * .7), dx: (i % 2 ? 1 : 0) * D.W * .035 };
  });
  var gap = D.H * .014, fs = D.W * .08, h = 0, w = 0;
  var measure = function () {
    h = lab ? lab.getBoundingClientRect().height + gap : 0; w = 0;
    cards.forEach(function (c) { c.e.style.fontSize = r3(fs) + "px"; var r = c.e.getBoundingClientRect(); h += r.height + gap; w = Math.max(w, r.width + c.dx); });
    return h - gap;
  };
  for (var k = 0; k < 20 && (measure() > A.h || w > A.w) && fs > D.W * .03; k++) fs *= .93;
  var total = measure(), y = nbPlace(lab, P, A, total, .15), x0 = mid ? A.x + (A.w - w) / 2 : A.x;
  if (lab) y += lab.getBoundingClientRect().height + gap;
  cards.forEach(function (c) { c.e.style.left = r3(x0 + c.dx) + "px"; c.e.style.top = r3(y) + "px"; y += c.e.getBoundingClientRect().height + gap; hide(c.e); });
  if (lab) hide(lab);
  return function (t) {
    var l = life(t, b.start, b.end, .25, .25); if (!l) { if (lab) hide(lab); cards.forEach(function (c) { hide(c.e); }); return ""; }
    var key = r3(l.q);
    if (lab) { show(lab, r3(E.out(l.p) * l.q)); }
    cards.forEach(function (c) {
      var a = clamp((t - c.at + .04) / .3), p = E.backS(a);
      if (a <= 0) { hide(c.e); key += ":0"; return; }
      show(c.e, r3(clamp(a * 2) * l.q));
      c.e.style.transform = "translateY(" + r3((1 - p) * -18 * U) + "px) rotate(" + r3(c.rot * (1 + (1 - p) * 2)) + "deg)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* Two cards side by side, "vs" circled between them, each landing as it's said. */
function nbVersus(b) {
  var P = nbPage(b), A = nbPx(P.area), items = (b.items || []).slice(0, 2);
  var lab = nbHead(b.text, A, P);
  var lh = lab ? lab.getBoundingClientRect().height + D.H * .016 : 0, gap = D.W * .1, cw = (A.w - gap) / 2;
  var ch = Math.min(A.h - lh, cw * .78);
  var cards = items.map(function (it, i) {
    var c = el("div", "nb-vs"); c.style.width = r3(cw) + "px"; c.style.height = r3(ch) + "px";
    var tx = el("div", "", c); tx.textContent = it.text; tx.style.maxWidth = r3(cw * .84) + "px";
    fitLines(c, tx, 3, cw, D.W * .075, D.W * .035);
    c.style.width = r3(cw) + "px";
    return { e: c, at: it.at, rot: i ? 2.2 : -2.2 };
  });
  var top = nbPlace(lab, P, A, lh + ch, .15), y = top + lh;
  cards.forEach(function (c, i) { c.e.style.left = r3(A.x + i * (cw + gap)) + "px"; c.e.style.top = r3(y + (i ? ch * .04 : 0)) + "px"; hide(c.e); });
  var vs = el("div", "nb-vsw"); vs.textContent = "vs"; vs.style.fontSize = r3(D.W * .07) + "px";
  var vr = vs.getBoundingClientRect(), vx = A.x + cw + gap / 2, vy = y + ch * .5;
  vs.style.left = r3(vx - vr.width / 2) + "px"; vs.style.top = r3(vy - vr.height * .56) + "px";
  var ink = nbInk(), ring = nbStroke(ink, nbLoop(vx, vy, vr.width * .78, vr.height * .55, b.id + 2), NB_TERRA, Math.max(3, 5 * U));
  hide(vs); hide(ink); if (lab) hide(lab);
  return function (t) {
    var l = life(t, b.start, b.end, .25, .25); if (!l) { hide(vs); hide(ink); if (lab) hide(lab); cards.forEach(function (c) { hide(c.e); }); return ""; }
    var o = r3(E.out(l.p) * l.q), key = o + "";
    if (lab) show(lab, o);
    var v = clamp(l.t / .2), d = E.inOut(clamp((l.t - .1) / .4));
    show(vs, r3(v * l.q)); show(ink, o); nbDraw(ring, d); key += ":" + r3(v) + ":" + r3(d);
    cards.forEach(function (c, i) {
      var a = clamp((t - c.at + .04) / .3), p = E.backS(a);
      if (a <= 0) { hide(c.e); key += ":0"; return; }
      show(c.e, r3(clamp(a * 2) * l.q));
      c.e.style.transform = "translateY(" + r3((1 - p) * 22 * U) + "px) rotate(" + r3(c.rot * (1 + (1 - p) * 1.5)) + "deg)";
      key += ":" + r3(a);
    });
    return key;
  };
}

/* Ten little drawn people, one circled and highlighted, with the count. */
function nbCrowd(b) {
  var P = nbPage(b), A = nbPx(P.area);
  var lab = nbHead(b.text, A, P);
  var lh = lab ? lab.getBoundingClientRect().height + D.H * .014 : 0;
  var cnt = b.value ? el("div", "nb-cnt") : null, cs = null;
  if (cnt) { cs = el("span", "", cnt); cs.textContent = b.value; fit(cnt, A.w * .9, D.W * .13, D.W * .06, cs); cs.style.display = "inline-block"; cs.style.minWidth = r3(cs.getBoundingClientRect().width) + "px"; }
  var vh = cnt ? cnt.getBoundingClientRect().height + D.H * .01 : 0;
  var cols = 5, rows = 2, cell = Math.min(A.w / cols, (A.h - lh - vh) / rows / 1.15), gh = cell * 1.15 * rows;
  var top = nbPlace(lab, P, A, lh + vh + gh, .15), y = top + lh;
  if (cnt) { var cr = cnt.getBoundingClientRect(); cnt.style.left = r3(nbMid(P) ? A.x + (A.w - cr.width) / 2 : A.x) + "px"; cnt.style.top = r3(y) + "px"; y += vh; }
  var ink = nbInk(), people = [], pick = 2, gx = A.x + (A.w - cell * cols) / 2, at = null;
  var hl = el("div", "nb-hlr"); hl.style.borderRadius = "50%";
  for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
    var i = r * cols + c, cx = gx + cell * (c + .5) + (rnd(b.id + i) - .5) * cell * .08, cy = y + cell * 1.15 * r + cell * .5, s = cell * .3;
    if (i === pick) { hl.style.left = r3(cx - s * 1.3) + "px"; hl.style.top = r3(cy - s * 1.45) + "px"; hl.style.width = r3(s * 2.6) + "px"; hl.style.height = r3(s * 3.1) + "px"; at = { x: cx, y: cy + s * .2, rx: s * 1.45, ry: s * 1.6 }; }
    var d = "M" + r3(cx + s * .42) + " " + r3(cy - s * .62) + " A" + r3(s * .42) + " " + r3(s * .42) + " 0 1 0 " + r3(cx + s * .419) + " " + r3(cy - s * .66) +
      " M" + r3(cx - s * .92) + " " + r3(cy + s * 1.15) + " Q" + r3(cx - s * .9) + " " + r3(cy + s * .05) + " " + r3(cx) + " " + r3(cy + s * .08) + " Q" + r3(cx + s * .9) + " " + r3(cy + s * .05) + " " + r3(cx + s * .92) + " " + r3(cy + s * 1.15);
    people.push(nbStroke(ink, d, NB_INK, Math.max(2.5, s * .13)));
  }
  var loop = nbStroke(ink, nbLoop(at.x, at.y, at.rx, at.ry, b.id + 9), NB_TERRA, Math.max(3, cell * .05));
  hide(ink); hide(hl); if (lab) hide(lab); if (cnt) hide(cnt);
  var count = cs ? counter(cs, b, .7) : null;
  return function (t) {
    var l = life(t, b.start, b.end, .25, .25); if (!l) { hide(ink); hide(hl); if (lab) hide(lab); if (cnt) hide(cnt); return ""; }
    var o = r3(E.out(l.p) * l.q), key = o + "";
    show(ink, o); if (lab) show(lab, o); if (cnt) { show(cnt, o); key += ":" + count(l.t); }
    people.forEach(function (p, i) { var d = E.out(clamp((l.t - i * .035) / .3)); nbDraw(p, d); key += ":" + r3(d); });
    var c = E.inOut(clamp((l.t - .75) / .45)), h = E.out(clamp((l.t - .8) / .25));
    nbDraw(loop, c); if (h > 0) { show(hl, r3(h * .9 * l.q)); } else hide(hl);
    return key + ":" + r3(c) + ":" + r3(h);
  };
}

/* A full page of type, the card off the page: a grey line, a huge line with its last word highlighted, a serif line.
   A figure gets the page to itself: huge in the serif, counting up, underlined, its label over it. */
function nbFull(b) {
  var P = nbPage(b), A = nbPx(P.area);
  if (b.value) {
    var e = el("div", "nb-num"); e.style.left = r3(A.x) + "px"; e.style.width = r3(A.w) + "px"; e.style.alignItems = "center"; e.style.textAlign = "center";
    var v = el("div", "v", e), vs = el("span", "", v); vs.textContent = b.value;
    var kl = b.kicker ? el("div", "nb-label", e) : null; if (kl) { kl.textContent = b.kicker; kl.style.fontSize = r3(D.W * .07) + "px"; kl.style.whiteSpace = "normal"; kl.style.color = "#17140F"; kl.style.fontWeight = "800"; kl.style.marginTop = ".1em"; }
    var px = fit(v, A.w * .9, D.W * .5, D.W * .14, vs);
    vs.style.display = "inline-block"; vs.style.minWidth = r3(vs.getBoundingClientRect().width) + "px";
    var top = nbPlace(e, P, A, e.getBoundingClientRect().height);
    var r = nbRect(vs, e), ink = nbInk(), under = nbStroke(ink, nbUnder(A.x + r.x, A.x + r.x + r.w, top + r.y + r.h * .95, b.id), NB_INK, Math.max(4, px * .025));
    var count = counter(vs, b, .9); hide(ink);
    return function (t) {
      var l = life(t, b.start, b.end, .3, .25); if (!l) { hide(e); hide(ink); return ""; }
      var p = E.out(l.p), o = r3(p * l.q);
      show(e, o); e.style.transform = "translateY(" + r3((1 - p) * 30 * U) + "px)";
      var u = E.inOut(clamp((l.t - .95) / .35)); if (u > 0) { show(ink, o); nbDraw(under, u); } else hide(ink);
      return o + ":" + count(l.t) + ":" + r3(u);
    };
  }
  var box = el("div", "nb-type"); box.style.left = r3(A.x) + "px"; box.style.width = r3(A.w) + "px";
  var kick = b.kicker ? el("div", "nb-kick", box) : null, big = el("div", "nb-big", box), tail = b.tail ? el("div", "nb-acc", box) : null;
  var ws = [], at = .05;
  var add = function (parent, text, gapS) { String(text).split(/\s+/).filter(Boolean).forEach(function (p, i) { if (i) parent.appendChild(document.createTextNode(" ")); var w = el("span", "nb-w", parent); w.textContent = p; ws.push({ e: w, at: at }); at += gapS; }); };
  if (kick) { add(kick, b.kicker, .05); at += .12; }
  add(big, b.text, .11);
  var lastBig = ws[ws.length - 1], hlAt = at + .02;
  if (tail) { at += .2; tail.style.display = "block"; tail.style.lineHeight = "1.05"; tail.style.marginTop = ".12em"; add(tail, b.tail, .07); }
  var short = String(b.text).split(/\s+/).length <= 2;
  var px = nbFit(box, big, kick, A, D.W * (short ? .23 : .17), D.W * .07, 3);
  if (tail) tail.style.fontSize = r3(Math.max(D.W * .05, px * .62)) + "px";
  while (box.getBoundingClientRect().height > A.h && px > D.W * .06) { px *= .92; big.style.fontSize = r3(px) + "px"; if (tail) tail.style.fontSize = r3(Math.max(D.W * .045, px * .62)) + "px"; }
  nbPlace(box, P, A, box.getBoundingClientRect().height);
  nbCentre(box, A);
  var r = nbRect(lastBig.e, big), hl = el("div", "nb-hlr", big);
  hl.style.left = r3(r.x - px * .06) + "px"; hl.style.top = r3(r.y + r.h * .4) + "px"; hl.style.width = r3(r.w + px * .14) + "px"; hl.style.height = r3(r.h * .48) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .01, .25); if (!l) { hide(box); return ""; }
    var o = r3(l.q); show(box, o); box.style.transform = "translateY(" + r3((1 - l.q) * -16 * U) + "px)";
    var key = o + "";
    ws.forEach(function (w) { var a = E.out(clamp((l.t - w.at) / .18)); w.e.style.opacity = r3(a); w.e.style.transform = "translateY(" + r3((1 - a) * px * .16) + "px)"; key += ":" + r3(a); });
    var m = E.inOut(clamp((l.t - hlAt) / .28)); hl.style.transform = "rotate(-1deg) scaleX(" + r3(m) + ")";
    return key + ":" + r3(m);
  };
}

/* The end page: the ask built big, its key word in the serif underlined in terracotta, an arrow drawn on down. */
function nbEnd(b) {
  var P = nbPage(b), A = nbPx(P.area);
  var box = el("div", "nb-type"); box.style.left = r3(A.x) + "px"; box.style.width = r3(A.w) + "px";
  var big = el("div", "nb-big", box), ws = [], keyW = null, accent = (b.accent || "").toLowerCase();
  String(b.text).split(/\s+/).filter(Boolean).forEach(function (p, i) {
    if (i) big.appendChild(document.createTextNode(" "));
    var isKey = !keyW && accent && p.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "") === accent;
    var w = el("span", "nb-w" + (isKey ? " nb-acc" : ""), big); w.textContent = p;
    var o = { e: w, at: .05 + i * .1 }; ws.push(o); if (isKey) keyW = o;
  });
  var px = nbFit(box, big, null, A, D.W * .17, D.W * .07, 3);
  var top = nbPlace(box, P, A, box.getBoundingClientRect().height), bh = box.getBoundingClientRect().height;
  nbCentre(box, A);
  var bx = parseFloat(box.style.left), ink = nbInk(), under = null;
  if (keyW) { var r = nbRect(keyW.e, box); under = nbStroke(ink, nbUnder(bx + r.x, bx + r.x + r.w, top + r.y + r.h * .93, b.id), NB_TERRA, Math.max(3, px * .055)); }
  var sx = A.x + A.w * .5, sy = top + bh + D.H * .03, ex = D.W * .8, ey = Math.min(D.H * .82, sy + D.H * .13);
  var arrow = nbArrow(ink, sx, sy, ex, ey, .28, NB_INK, Math.max(3, 6 * U));
  hide(ink);
  var done = (ws[ws.length - 1] || { at: 0 }).at + .2;
  return function (t) {
    var l = life(t, b.start, b.end, .01, .25); if (!l) { hide(box); hide(ink); return ""; }
    var o = r3(l.q); show(box, o);
    var key = o + "";
    ws.forEach(function (w) { var a = E.out(clamp((l.t - w.at) / .18)); w.e.style.opacity = r3(a); w.e.style.transform = "translateY(" + r3((1 - a) * px * .16) + "px)"; key += ":" + r3(a); });
    var u = E.inOut(clamp((l.t - done) / .3)), a2 = clamp((l.t - done - .2) / .45);
    if (u > 0 || a2 > 0) { show(ink, o); if (under) nbDraw(under, u); arrow(E.out(a2)); } else hide(ink);
    return key + ":" + r3(u) + ":" + r3(a2);
  };
}

/* The paper: warm cream with a soft light, a faint dot grid (squares on the second colour), fibres. */
function nbSet() {
  var v = (D.variant || 0) % 2;
  el("div", "nb-paper").style.background = v ? "radial-gradient(ellipse 90% 72% at 50% 40%,#F6F3EC 0%,#F1EDE5 52%,#E6E0D5 100%)" : "radial-gradient(ellipse 90% 72% at 50% 40%,#F8F3EA 0%,#F3ECE1 52%,#E8DFD1 100%)";
  var g = el("div", "nb-grid"), s = r3(Math.max(12, 46 * U));
  if (v) g.style.backgroundImage = "linear-gradient(rgba(120,105,85,.085) 1px,transparent 1px),linear-gradient(90deg,rgba(120,105,85,.085) 1px,transparent 1px)";
  else g.style.backgroundImage = "radial-gradient(circle,rgba(120,105,85,.26) " + r3(Math.max(1, 1.7 * U)) + "px,transparent " + r3(Math.max(1.4, 2.4 * U)) + "px)";
  g.style.backgroundSize = s + "px " + s + "px";
  g.style.backgroundPosition = r3(D.W / 2 % Number(s)) + "px " + r3(D.H * .1 % Number(s)) + "px";
  // Fibres and specks in the paper, drawn once on a canvas: a noise filter over the whole page is slow to paint, and a
  // page still being painted when it's captured comes out with holes.
  var cv = el("canvas", "nb-fib"), k = 97 + 31 * v, n = Math.round(D.W * D.H / 2600);
  cv.width = D.W; cv.height = D.H;
  var c = cv.getContext("2d"); c.lineCap = "round";
  for (var i = 0; i < n; i++) {
    var x = rnd(k + i * 4.1) * D.W, y = rnd(k + i * 7.3 + 1) * D.H, a = rnd(k + i * 2.9 + 2) * Math.PI, l = (3 + rnd(k + i * 5.7 + 3) * 11) * U;
    c.strokeStyle = "rgba(105,88,66," + r3(.035 + rnd(k + i * 3.3 + 4) * .06) + ")"; c.lineWidth = r3((.6 + rnd(k + i * 1.7 + 5) * .7) * U);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + .5) * l * .5, y + Math.sin(a + .5) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  for (var j = 0; j < n / 2; j++) {
    c.fillStyle = "rgba(95,80,60," + r3(.04 + rnd(k + j * 6.1 + 6) * .08) + ")";
    c.beginPath(); c.arc(rnd(k + j * 8.3 + 7) * D.W, rnd(k + j * 9.7 + 8) * D.H, (.5 + rnd(k + j * 4.9 + 9) * .8) * U, 0, 6.2832); c.fill();
  }
}
`;

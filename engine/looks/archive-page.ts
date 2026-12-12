/**
 * Archive's drawings, for the look page (engine/design-page.ts concatenates these into its CSS and script, so they use
 * its helpers: el, life, fit, fitLines, parseNum, fmtNum, rnd, r3, show, hide, E, U, D, G). Pure: no Node imports.
 *
 *  set       a stage, drawn once as a still (engine/look.ts holds it): aged paper, and on it the sky panel with its
 *            clouds, the skyline and the street (day, or dusk), or a map sheet (a sea chart, a street plan)
 *  big       the phrase's word, huge, in navy serif; the words before it on a paper label, the words after it in
 *            italic with a blue rule (cream at dusk)
 *  number    the same, the figure counting up (a year stands as it is)
 *  world     the pieces of the world flying in (the sky drops, the city rises from below) until their stage takes
 *            over, and the things a line is about: a tower rising, a plane crossing, a house, a factory, coins, a
 *            station clock, the sun (the moon at dusk), a phone, a cup, a book, a crowd
 *  map       pins dropping on the sheet's places, a label on each, a dashed route drawing from one to the next
 *  timeline  a paper strip: a ruler of the decades told, a blue bar running to each year, the year counting along
 *  pie       a paper card, a hatched disc, the share filling in blue
 *  height    paper columns rising to the figures from a baseline, the tallest in blue, a dotted line from its top
 *
 * Everything is drawn from shapes in code (no images, nothing fetched). Each thing in the world is drawn in a slot
 * (arThing): a cut-out picture can take the slot later and the rest stays as it is. Every frame is computed from t,
 * and what holds still returns the same key, so the capture reuses the frame.
 */

import { SCENE_FADE } from "../design";
import { ARCHIVE } from "./archive";

export const ARCHIVE_CSS = String.raw`
.ar-full{left:0;top:0;width:100%;height:100%;pointer-events:none}
#root .ar-abs{position:absolute}
.ar-full svg{position:absolute;left:0;top:0}
.ar-hero{white-space:nowrap;font-family:'DM Serif Display','Noto Serif',Georgia,'Times New Roman',serif;font-weight:700;font-synthesis:none;line-height:1.02;letter-spacing:-.018em;text-align:center;will-change:transform,opacity}
.ar-hero.two{white-space:normal;text-wrap:balance;line-height:.98}
.ar-kick{white-space:nowrap;font-family:'Inter',sans-serif;font-weight:650;text-transform:uppercase;letter-spacing:.15em;line-height:1;padding:.5em .78em .46em .9em;box-shadow:0 2px 3px rgba(40,26,10,.22),0 6px 14px rgba(40,26,10,.12);will-change:transform,opacity}
.ar-tail{white-space:nowrap;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;font-synthesis:none;line-height:1.1;will-change:transform,opacity}
.ar-rule{height:4px;border-radius:2px;transform-origin:0 50%}
.ar-tag{white-space:nowrap;font-family:'Inter',sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.1em;line-height:1;padding:.55em .8em .5em;border-radius:.3em;box-shadow:0 3px 8px rgba(30,20,10,.25)}
.ar-num{white-space:nowrap;font-family:'Inter',sans-serif;font-weight:700;letter-spacing:.06em;line-height:1}
.ar-cap{white-space:nowrap;font-family:'Instrument Serif','Noto Serif',Georgia,serif;font-style:italic;font-weight:400;font-synthesis:none;line-height:1.1}
.ar-year{white-space:nowrap;font-family:'DM Serif Display','Noto Serif',Georgia,serif;font-weight:700;font-synthesis:none;line-height:1}
`;

export const ARCHIVE_JS = String.raw`
/* ======================= Archive ======================= */
var AR = {
  navy: "#1B2A4A", blue: "#2D5DA8", cream: "#F4ECDC", rim: "#FBF8F1", manila: "#E9D8AE", ink: "#3B3124",
  build: ${ARCHIVE.build}, settle: ${ARCHIVE.settle}, release: ${ARCHIVE.release}, count: ${ARCHIVE.count}, fade: ${SCENE_FADE},
  // How fast a word rises while it is up (px a second at 1080): the page never stands still, as a film doesn't.
  rise: 9
};
var arN = 0;
function arId(p) { return "ar" + p + (++arN); }
function arP(x) { return r3(x); }

/* ---------- geometry: where everything sits, for any frame shape ---------- */
function arGeo() {
  if (G.ar) return G.ar;
  var W = D.W, H = D.H, wide = W > H * 1.15, sq = !wide && H < W * 1.3, g = { W: W, H: H, wide: wide, sq: sq };
  g.word = wide ? { cx: W * .5, cy: H * .19, w: W * .66, px: H * .21 } : sq ? { cx: W * .5, cy: H * .18, w: W * .86, px: H * .17 } : { cx: W * .5, cy: H * .19, w: W * .86, px: H * .158 };
  g.sky = wide ? { x: W * .024, y: H * .035, w: W * .952, h: H * .645 } : { x: W * .036, y: H * .026, w: W * .928, h: H * (sq ? .66 : .644) };
  g.horizon = wide ? H * .668 : sq ? H * .675 : H * .656;
  g.street = { y: g.horizon - H * .012, b: wide ? H * .958 : sq ? H * .955 : H * .936 };
  // The band of sky between the words and the rooftops, where clouds and sky things sit.
  g.air = wide ? { y: H * .44, h: H * .16 } : sq ? { y: H * .43, h: H * .15 } : { y: H * .425, h: H * .12 };
  g.sheet = wide ? { x: W * .2, y: H * .37, w: W * .6, h: H * .58 } : sq ? { x: W * .07, y: H * .37, w: W * .86, h: H * .58 } : { x: W * .05, y: H * .365, w: W * .9, h: H * .585 };
  g.strip = wide ? { x: W * .12, y: H * .7, w: W * .76, h: H * .24 } : { x: W * .05, y: sq ? H * .72 : H * .765, w: W * .9, h: sq ? H * .22 : H * .155 };
  g.card = wide ? { x: W * .66, y: H * .42, s: H * .46 } : sq ? { x: W * .6, y: H * .52, s: W * .34 } : { x: W * .55, y: H * .6, s: W * .38 };
  g.chart = wide ? { x: W * .22, y: H * .38, w: W * .56, h: H * .55 } : sq ? { x: W * .1, y: H * .38, w: W * .8, h: H * .54 } : { x: W * .1, y: H * .385, w: W * .8, h: H * .5 };
  G.ar = g;
  return g;
}

/* ---------- paper ---------- */
/* A torn edge around a box: the sides in "edges" are torn, the rest straight. */
function arTorn(x, y, w, h, seed, jag, edges) {
  var pts = [], st = 11 * U, i, n, e = edges || "tlbr";
  function j(k) { return ((rnd(seed + k * 1.618) - .5) * 1.3 + (rnd(seed * 3 + k * .37) - .5) * .7) * jag; }
  n = Math.max(2, Math.round(w / st));
  for (i = 0; i <= n; i++) pts.push([x + w * i / n, y + (e.indexOf("t") >= 0 ? j(i) : 0)]);
  n = Math.max(2, Math.round(h / st));
  for (i = 1; i <= n; i++) pts.push([x + w + (e.indexOf("r") >= 0 ? j(400 + i) : 0), y + h * i / n]);
  n = Math.max(2, Math.round(w / st));
  for (i = n - 1; i >= 0; i--) pts.push([x + w * i / n, y + h + (e.indexOf("b") >= 0 ? j(800 + i) : 0)]);
  n = Math.max(2, Math.round(h / st));
  for (i = n - 1; i >= 1; i--) pts.push([x + (e.indexOf("l") >= 0 ? j(1200 + i) : 0), y + h * i / n]);
  return "M" + pts.map(function (p) { return arP(p[0]) + " " + arP(p[1]); }).join("L") + "Z";
}
function arShadow(id, dy, blur, o) {
  return '<filter id="' + id + '" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="' + arP(dy * U) + '" stdDeviation="' + arP(blur * U) + '" flood-color="#2A1C0C" flood-opacity="' + o + '"/></filter>';
}
/* A cut-out: a white torn rim under the shape, and a soft shadow under both. */
function arCut(inner, rim, sh) {
  var f = arId("f");
  return '<defs>' + arShadow(f, sh ? sh[0] : 4, sh ? sh[1] : 5, sh ? sh[2] : .3) + '</defs><g filter="url(#' + f + ')">' + rim + inner + '</g>';
}
/* A full-frame drawing (its own svg), placed at 0,0. */
function arLayer(svg, parent) {
  var d = el("div", "ar-full ar-abs", parent);
  d.innerHTML = '<svg width="' + D.W + '" height="' + D.H + '" viewBox="0 0 ' + D.W + ' ' + D.H + '">' + svg + '</svg>';
  return d;
}
/* A drawing in its own box (x, y, w, h in the frame), its svg in local units vw x vh. */
function arBox(x, y, w, h, vw, vh, svg, parent) {
  var d = el("div", "ar-abs", parent);
  d.style.left = arP(x) + "px"; d.style.top = arP(y) + "px"; d.style.width = arP(w) + "px"; d.style.height = arP(h) + "px";
  d.innerHTML = '<svg width="' + arP(w) + '" height="' + arP(h) + '" viewBox="0 0 ' + vw + ' ' + vh + '" style="overflow:visible">' + svg + '</svg>';
  return d;
}

/* The desk: aged paper, its fibres and blotches, darker at the edges. */
function arDesk() {
  var W = D.W, H = D.H, f1 = arId("n"), f2 = arId("n"), gr = arId("g");
  var svg = '<defs>' +
    '<radialGradient id="' + gr + '" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#EFE7D5"/><stop offset=".62" stop-color="#E6DBC3"/><stop offset="1" stop-color="#CDBB98"/></radialGradient>' +
    '<filter id="' + f1 + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .36  0 0 0 0 .27  0 0 0 0 .16  1.1 0 0 0 -.5"/></filter>' +
    '<filter id="' + f2 + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + arP(.0032 / U) + '" numOctaves="3" seed="3"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .37  0 0 0 0 .2  1.4 0 0 0 -.62"/></filter>' +
    '</defs><rect width="' + W + '" height="' + H + '" fill="url(#' + gr + ')"/>' +
    '<rect width="' + W + '" height="' + H + '" filter="url(#' + f2 + ')" opacity=".55"/>' +
    '<rect width="' + W + '" height="' + H + '" filter="url(#' + f1 + ')" opacity=".32"/>';
  // A few long paper fibres.
  for (var k = 0; k < 70; k++) {
    var x = rnd(k * 3.1) * W, y = rnd(k * 7.7 + 1) * H, a = rnd(k * 1.3) * Math.PI, L = (8 + rnd(k * 5.3) * 26) * U;
    svg += '<path d="M' + arP(x) + ' ' + arP(y) + 'q' + arP(Math.cos(a) * L * .5 + 3 * U) + ' ' + arP(Math.sin(a) * L * .5) + ' ' + arP(Math.cos(a) * L) + ' ' + arP(Math.sin(a) * L) + '" stroke="#7A6446" stroke-opacity=".16" stroke-width="' + arP(1.2 * U) + '" fill="none"/>';
  }
  arLayer(svg);
}

/* ---------- the world's pieces (each the same in its stage's still and in the drawing that flies it in) ---------- */
function arSkySvg(g, dusk) {
  var s = g.sky, gr = arId("g"), st = arId("g");
  var stops = dusk ? '<stop offset="0" stop-color="#1F2B4A"/><stop offset=".55" stop-color="#34446A"/><stop offset=".85" stop-color="#5B5F7E"/><stop offset="1" stop-color="#8A6F74"/>'
    : '<stop offset="0" stop-color="#8DB0CF"/><stop offset=".5" stop-color="#AFC8DC"/><stop offset=".86" stop-color="#D5E0E4"/><stop offset="1" stop-color="#E6E6DC"/>';
  var inner = '<defs><linearGradient id="' + gr + '" x1="0" y1="0" x2="0" y2="1">' + stops + '</linearGradient>' +
    '<pattern id="' + st + '" width="' + arP(7 * U) + '" height="' + arP(7 * U) + '" patternUnits="userSpaceOnUse"><circle cx="' + arP(3.5 * U) + '" cy="' + arP(3.5 * U) + '" r="' + arP(1.05 * U) + '" fill="' + (dusk ? "#FFFFFF" : "#1B2A4A") + '" opacity="' + (dusk ? ".05" : ".045") + '"/></pattern></defs>' +
    '<path d="' + arTorn(s.x, s.y, s.w, s.h, 11, 3.2 * U) + '" fill="url(#' + gr + ')"/><path d="' + arTorn(s.x, s.y, s.w, s.h, 11, 3.2 * U) + '" fill="url(#' + st + ')"/>';
  if (dusk) for (var k = 0; k < 46; k++) {
    var sx = s.x + rnd(k * 9.1 + 2) * s.w, sy = s.y + rnd(k * 4.3 + 5) * s.h * .55, r = (1 + rnd(k * 2.2) * 1.8) * U;
    inner += '<circle cx="' + arP(sx) + '" cy="' + arP(sy) + '" r="' + arP(r) + '" fill="#F6EBD0" opacity="' + arP(.35 + rnd(k) * .5) + '"/>';
  }
  var rim = '<path d="' + arTorn(s.x - 5 * U, s.y - 5 * U, s.w + 10 * U, s.h + 10 * U, 23, 4.6 * U) + '" fill="' + AR.rim + '"/>';
  return arCut(inner, rim, [5, 7, .28]);
}
/* Each cloud is its own box (they pop in one by one). */
function arCloudSpecs(g) {
  var W = g.W, a = g.air, w = g.wide ? W * .16 : W * .27;
  return [
    { cx: W * .2, cy: a.y - a.h * .05, w: w },
    { cx: W * .8, cy: a.y + a.h * .25, w: w * .82 },
    { cx: W * .56, cy: a.y - a.h * .42, w: w * .52 }
  ];
}
function arCloudSvg(c, i, dusk) {
  var gr = arId("g"), w = 200, puffs = [[-.34, .1, .17], [-.15, -.06, .26], [.08, -.12, .3], [.3, .02, .21], [.44, .12, .13]];
  var shapes = function (grow, fill) {
    var s = "";
    puffs.forEach(function (p) { s += '<circle cx="' + arP(100 + p[0] * w) + '" cy="' + arP(60 + p[1] * w) + '" r="' + arP(p[2] * w + grow) + '" fill="' + fill + '"/>'; });
    return s + '<rect x="' + arP(100 - .44 * w - grow) + '" y="' + arP(60 + .02 * w - grow) + '" width="' + arP(.9 * w + 2 * grow) + '" height="' + arP(.16 * w + 2 * grow) + '" rx="' + arP(.08 * w + grow) + '" fill="' + fill + '"/>';
  };
  var top = dusk ? "#A9B3C9" : "#FFFFFF", bot = dusk ? "#6F7894" : "#D9DCDA";
  var inner = '<defs><linearGradient id="' + gr + '" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="' + top + '"/><stop offset="1" stop-color="' + bot + '"/></linearGradient></defs>' + shapes(0, "url(#" + gr + ")");
  return arCut(inner, shapes(5, dusk ? "#C9CCD6" : AR.rim), [4, 5, .22]);
}
function arClouds(g, dusk, parent) {
  return arCloudSpecs(g).map(function (c, i) {
    var h = c.w * .62;
    return arBox(c.cx - c.w / 2, c.cy - h / 2, c.w, h, 200, 124, arCloudSvg(c, i, dusk), parent);
  });
}
/* The skyline: a pale far row, and a near row of warm buildings with windows, each with a white cut edge. */
function arSkylineSvg(g, dusk) {
  var W = g.W, H = g.H, base = g.horizon + H * .02, far = "", near = "", wins = "", x, k;
  var farC = dusk ? "#3A466A" : "#A3B2C0", palette = dusk ? ["#5A4E5C", "#4E4A5E", "#665463", "#4A4456", "#5E5260"] : ["#B98D5F", "#A66F4C", "#C9A77C", "#8F5D40", "#D2B48A", "#B07D57"];
  var win = dusk ? "#F2C66C" : "#5E4C3A", sc = g.wide ? 1 : 1, top = g.air.y + g.air.h * .55;
  for (x = -W * .02, k = 0; x < W * 1.02; k++) {
    var w = (g.wide ? .035 : .055) * W + rnd(k * 2.7 + 1) * W * (g.wide ? .04 : .06), h = (H * (g.wide ? .1 : .06)) + rnd(k * 5.1 + 3) * H * (g.wide ? .12 : .075);
    var y = Math.max(top - H * .02, g.horizon - h);
    far += '<path d="M' + arP(x) + ' ' + arP(base) + 'V' + arP(y) + (k % 3 === 0 ? 'h' + arP(w * .3) + 'v' + arP(-H * .012) + 'h' + arP(w * .4) + 'v' + arP(H * .012) : '') + 'H' + arP(x + w) + 'V' + arP(base) + 'Z"/>';
    x += w - W * .004;
  }
  for (x = -W * .03, k = 0; x < W * 1.03; k++) {
    var bw = (g.wide ? .045 : .075) * W + rnd(k * 3.3 + 9) * W * (g.wide ? .05 : .07), bh = H * (g.wide ? .06 : .045) + rnd(k * 7.9 + 4) * H * (g.wide ? .15 : .1);
    var by = Math.max(top, g.horizon - bh), c = palette[k % palette.length], kind = Math.floor(rnd(k * 1.9 + 7) * 5);
    var body = 'M' + arP(x) + ' ' + arP(base) + 'V' + arP(by);
    if (kind === 1) body += 'H' + arP(x + bw * .15) + 'V' + arP(by - H * .016) + 'H' + arP(x + bw * .85) + 'V' + arP(by);
    else if (kind === 2) body += 'L' + arP(x + bw / 2) + ' ' + arP(by - bw * .32);
    body += 'H' + arP(x + bw) + 'V' + arP(base) + 'Z';
    near += '<path d="' + body + '" fill="' + c + '" stroke="' + (dusk ? "#8E8AA0" : AR.rim) + '" stroke-width="' + arP(3.2 * U) + '" stroke-linejoin="round"/>';
    if (kind === 3) near += '<path d="M' + arP(x + bw * .5) + ' ' + arP(by) + 'V' + arP(by - H * .03) + '" stroke="' + c + '" stroke-width="' + arP(3 * U) + '"/>';
    if (kind === 4) { var tx = x + bw * .3; near += '<path d="M' + arP(tx) + ' ' + arP(by) + 'v' + arP(-H * .01) + 'h' + arP(bw * .26) + 'v' + arP(H * .01) + 'M' + arP(tx - 2 * U) + ' ' + arP(by - H * .01) + 'h' + arP(bw * .3) + 'v' + arP(-H * .016) + 'q' + arP(-bw * .15) + ' ' + arP(-H * .012) + ' ' + arP(-bw * .3) + ' 0z" fill="' + (dusk ? "#3E3A4C" : "#6E5440") + '"/>'; }
    // Windows: rows and columns, a few lit at dusk.
    var cols = Math.max(2, Math.floor(bw / (13 * U))), rows = Math.floor((g.horizon - by - 8 * U) / (17 * U));
    for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
      var lit = rnd(k * 31 + r * 7 + q * 3);
      if (!dusk && lit < .12) continue;
      if (dusk && lit < .55) continue;
      wins += '<rect x="' + arP(x + (q + .5) * bw / cols - 2.6 * U) + '" y="' + arP(by + 8 * U + r * 17 * U) + '" width="' + arP(5.2 * U) + '" height="' + arP(8 * U) + '" fill="' + win + '" opacity="' + (dusk ? arP(.55 + lit * .4) : ".42") + '"/>';
    }
    x += bw - W * .006;
  }
  var inner = '<g fill="' + farC + '" stroke="' + (dusk ? "#5B6488" : "#C9D3DB") + '" stroke-width="' + arP(2 * U) + '">' + far + '</g>' + near + wins;
  return arCut(inner, "", [3, 4, .25]);
}
/* The street: shop fronts with awnings, a pavement, the road with its line and a few old cars, lamps. */
function arStreetSvg(g, dusk) {
  var W = g.W, H = g.H, y0 = g.street.y, y1 = g.street.b, h = y1 - y0, clip = arId("c"), x, k, s = "";
  var path = arTorn(-W * .02, y0, W * 1.04, h, 51, 3.4 * U, "tb");
  var shopB = y0 + h * .4, walkB = shopB + h * .1, roadB = walkB + h * .38;
  var fac = dusk ? ["#4C4252", "#5A4A4E", "#48475A", "#57444A"] : ["#9C6446", "#B88C63", "#8A5A40", "#C2A07A", "#7E5640"];
  s += '<rect x="0" y="' + arP(y0) + '" width="' + W + '" height="' + arP(h) + '" fill="' + (dusk ? "#3C3846" : "#8C6A50") + '"/>';
  for (x = -W * .02, k = 0; x < W * 1.02; k++) {
    var fw = W * (g.wide ? .07 : .12) + rnd(k * 4.4 + 2) * W * (g.wide ? .05 : .08), c = fac[k % fac.length];
    s += '<rect x="' + arP(x) + '" y="' + arP(y0) + '" width="' + arP(fw) + '" height="' + arP(shopB - y0) + '" fill="' + c + '" stroke="' + (dusk ? "#2C2834" : "#5E4532") + '" stroke-width="' + arP(1.5 * U) + '"/>';
    var wy = y0 + (shopB - y0) * .38, wh = (shopB - y0) * .5;
    s += '<rect x="' + arP(x + fw * .1) + '" y="' + arP(wy) + '" width="' + arP(fw * .46) + '" height="' + arP(wh) + '" fill="' + (dusk ? "#E9B95E" : "#2E3440") + '" opacity="' + (dusk ? ".85" : ".88") + '"/>';
    s += '<rect x="' + arP(x + fw * .64) + '" y="' + arP(wy - wh * .1) + '" width="' + arP(fw * .22) + '" height="' + arP(wh * 1.1) + '" fill="' + (dusk ? "#2A2630" : "#3A2E26") + '"/>';
    var aw = ["#C4473A", "#2D5DA8", "#4E7A5A", "#D9A441"][k % 4];
    for (var st = 0; st < 6; st++) s += '<path d="M' + arP(x + fw * .06 + st * fw * .085) + ' ' + arP(wy - wh * .3) + 'h' + arP(fw * .085) + 'l' + arP(fw * .02) + ' ' + arP(wh * .26) + 'h' + arP(-fw * .125) + 'z" fill="' + (st % 2 ? (dusk ? "#CFC5B2" : "#F1E8D6") : aw) + '" opacity="' + (dusk ? ".7" : "1") + '"/>';
    x += fw;
  }
  s += '<rect x="0" y="' + arP(shopB) + '" width="' + W + '" height="' + arP(walkB - shopB) + '" fill="' + (dusk ? "#5C5866" : "#CDBFA6") + '"/>';
  for (x = 0; x < W; x += 60 * U) s += '<path d="M' + arP(x) + ' ' + arP(shopB) + 'v' + arP(walkB - shopB) + '" stroke="' + (dusk ? "#4A4654" : "#B3A388") + '" stroke-width="' + arP(1.4 * U) + '"/>';
  s += '<rect x="0" y="' + arP(walkB) + '" width="' + W + '" height="' + arP(roadB - walkB) + '" fill="' + (dusk ? "#2B2A33" : "#4D4A48") + '"/>';
  s += '<path d="M0 ' + arP(walkB) + 'H' + W + '" stroke="' + (dusk ? "#77707F" : "#E6DDCB") + '" stroke-width="' + arP(3 * U) + '"/>';
  for (x = W * .02; x < W; x += 90 * U) s += '<rect x="' + arP(x) + '" y="' + arP((walkB + roadB) / 2 - 2 * U) + '" width="' + arP(44 * U) + '" height="' + arP(4 * U) + '" fill="' + (dusk ? "#C9B886" : "#E8DDB8") + '" opacity=".85"/>';
  s += '<rect x="0" y="' + arP(roadB) + '" width="' + W + '" height="' + arP(y1 - roadB + 8 * U) + '" fill="' + (dusk ? "#55515F" : "#BFB096") + '"/>';
  // Lamps on the pavement.
  for (k = 0; k < (g.wide ? 5 : 3); k++) {
    var lx = W * (.16 + k * (g.wide ? .18 : .34)), ly = walkB - 2 * U;
    s += '<path d="M' + arP(lx) + ' ' + arP(ly) + 'V' + arP(y0 + h * .08) + '" stroke="#2A2622" stroke-width="' + arP(4 * U) + '"/><circle cx="' + arP(lx) + '" cy="' + arP(y0 + h * .07) + '" r="' + arP(9 * U) + '" fill="' + (dusk ? "#FFE3A0" : "#EDE3C8") + '" stroke="#2A2622" stroke-width="' + arP(2.5 * U) + '"/>';
    if (dusk) s += '<circle cx="' + arP(lx) + '" cy="' + arP(y0 + h * .07) + '" r="' + arP(34 * U) + '" fill="#FFD27A" opacity=".16"/>';
  }
  // Cars on the road.
  var cars = g.wide ? [.12, .42, .7, .9] : [.16, .55, .9], cc = ["#E1B13F", "#EDE3CF", "#8C3B2E", "#3E6E73"];
  cars.forEach(function (f, i) { s += arCar(W * f, (walkB + roadB) / 2 + (i % 2 ? h * .1 : -h * .02), (g.wide ? 120 : 150) * U, cc[i % cc.length], dusk); });
  var inner = '<defs><clipPath id="' + clip + '"><path d="' + path + '"/></clipPath></defs><g clip-path="url(#' + clip + ')">' + s + '</g>';
  var rim = '<path d="' + arTorn(-W * .02, y0 - 5 * U, W * 1.04, h + 10 * U, 77, 4.8 * U, "tb") + '" fill="' + AR.rim + '"/>';
  return arCut(inner, rim, [-3, 6, .3]);
}
function arCar(cx, cy, L, c, dusk) {
  var h = L * .36, x = cx - L / 2, y = cy - h / 2, w = L * .13;
  var s = '<path d="M' + arP(x) + ' ' + arP(y + h * .78) + 'q0 ' + arP(-h * .36) + ' ' + arP(L * .14) + ' ' + arP(-h * .4) + 'l' + arP(L * .12) + ' ' + arP(-h * .36) + 'h' + arP(L * .4) + 'l' + arP(L * .12) + ' ' + arP(h * .36) + 'q' + arP(L * .2) + ' ' + arP(h * .02) + ' ' + arP(L * .22) + ' ' + arP(h * .4) + 'z" fill="' + c + '" stroke="#2A2420" stroke-width="' + arP(2 * U) + '"/>';
  s += '<path d="M' + arP(x + L * .29) + ' ' + arP(y + h * .36) + 'l' + arP(L * .08) + ' ' + arP(-h * .24) + 'h' + arP(L * .14) + 'v' + arP(h * .24) + 'zM' + arP(x + L * .54) + ' ' + arP(y + h * .36) + 'v' + arP(-h * .24) + 'h' + arP(L * .12) + 'l' + arP(L * .08) + ' ' + arP(h * .24) + 'z" fill="' + (dusk ? "#F0D9A0" : "#9FB6C8") + '"/>';
  [x + L * .2, x + L * .78].forEach(function (wx) { s += '<circle cx="' + arP(wx) + '" cy="' + arP(y + h * .8) + '" r="' + arP(w) + '" fill="#1E1C1B"/><circle cx="' + arP(wx) + '" cy="' + arP(y + h * .8) + '" r="' + arP(w * .45) + '" fill="#BDB6A8"/>'; });
  if (dusk) s += '<circle cx="' + arP(x + L * .99) + '" cy="' + arP(y + h * .6) + '" r="' + arP(L * .05) + '" fill="#FFE7A8"/>';
  return s;
}
/* A map sheet: a sea chart (coasts, depth lines, a grid, a compass) or a street plan (blocks, avenues, a river, a park). */
function arSheetSvg(g, kind) {
  var s = g.sheet, clip = arId("c"), gr = arId("g"), inner = "", k, R = arTorn(s.x, s.y, s.w, s.h, kind === "plan" ? 61 : 41, 2.4 * U);
  inner += '<defs><clipPath id="' + clip + '"><path d="' + R + '"/></clipPath><radialGradient id="' + gr + '" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#F1E8D2"/><stop offset="1" stop-color="#DDCDAA"/></radialGradient></defs>';
  var c = '<rect x="' + arP(s.x) + '" y="' + arP(s.y) + '" width="' + arP(s.w) + '" height="' + arP(s.h) + '" fill="url(#' + gr + ')"/>';
  var spots = arSpots(g, kind);
  if (kind === "chart") {
    c += '<rect x="' + arP(s.x) + '" y="' + arP(s.y) + '" width="' + arP(s.w) + '" height="' + arP(s.h) + '" fill="#BFD5D6" opacity=".85"/>';
    // Depth lines out from each coast, then the land.
    arLands(g).forEach(function (L) {
      [1.22, 1.12].forEach(function (sc, i) { c += '<path d="' + arBlob(L, sc) + '" fill="none" stroke="#7FA2AE" stroke-width="' + arP(1.6 * U) + '" stroke-dasharray="' + arP(6 * U) + ' ' + arP(5 * U) + '" opacity="' + (.5 - i * .1) + '"/>'; });
    });
    arLands(g).forEach(function (L) {
      c += '<path d="' + arBlob(L, 1.04) + '" fill="#9DBCC2" opacity=".55"/><path d="' + arBlob(L, 1) + '" fill="#E7DAB8" stroke="#5E5446" stroke-width="' + arP(2.2 * U) + '"/>';
      c += '<path d="' + arBlob(L, .7) + '" fill="none" stroke="#C9B58C" stroke-width="' + arP(1.4 * U) + '"/><path d="' + arBlob(L, .42) + '" fill="#D6C59C" opacity=".7"/>';
      // A river to the sea.
      var a = L.seed * 2.1, x0 = L.cx + Math.cos(a) * L.r * .15, y0 = L.cy + Math.sin(a) * L.r * .15, x1 = L.cx + Math.cos(a) * L.r * 1.02, y1 = L.cy + Math.sin(a) * L.r * 1.02;
      c += '<path d="M' + arP(x0) + ' ' + arP(y0) + 'Q' + arP((x0 + x1) / 2 + L.r * .2) + ' ' + arP((y0 + y1) / 2 - L.r * .15) + ' ' + arP(x1) + ' ' + arP(y1) + '" fill="none" stroke="#6E9AB0" stroke-width="' + arP(2.4 * U) + '"/>';
    });
    for (k = 1; k < 6; k++) c += '<path d="M' + arP(s.x + s.w * k / 6) + ' ' + arP(s.y) + 'V' + arP(s.y + s.h) + 'M' + arP(s.x) + ' ' + arP(s.y + s.h * k / 6) + 'H' + arP(s.x + s.w) + '" stroke="#3D4A5C" stroke-width="' + arP(1 * U) + '" opacity=".28"/>';
    spots.forEach(function (p) { c += '<circle cx="' + arP(p.x) + '" cy="' + arP(p.y) + '" r="' + arP(4 * U) + '" fill="#5E5446" opacity=".55"/>'; });
    c += arCompass(s.x + s.w * .86, s.y + s.h * .87, 46 * U);
  } else {
    var ang = -9 * Math.PI / 180, cx = s.x + s.w / 2, cy = s.y + s.h / 2, bw = 74 * U, bh = 58 * U, st = 15 * U;
    c += '<g transform="rotate(-9 ' + arP(cx) + ' ' + arP(cy) + ')">';
    for (var i = -9; i <= 9; i++) for (var j = -11; j <= 11; j++) {
      var bx = cx + i * (bw + st) - bw / 2 + (j % 2 ? 0 : 0), by = cy + j * (bh + st) - bh / 2, park = (i === 2 || i === 3) && (j === -3 || j === -2);
      if (rnd(i * 13 + j * 7 + 5) < .06) continue;
      c += '<rect x="' + arP(bx) + '" y="' + arP(by) + '" width="' + arP(bw) + '" height="' + arP(bh) + '" rx="' + arP(4 * U) + '" fill="' + (park ? "#C2CCA2" : "#E2D3B0") + '" stroke="#9A8A6C" stroke-width="' + arP(1.2 * U) + '"/>';
      if (park) for (var t = 0; t < 4; t++) c += '<circle cx="' + arP(bx + bw * (.2 + rnd(i + j + t) * .6)) + '" cy="' + arP(by + bh * (.2 + rnd(i * j + t * 3) * .6)) + '" r="' + arP(5 * U) + '" fill="#8FA27A"/>';
    }
    // Two avenues and a diagonal.
    c += '<path d="M' + arP(cx - (bw + st) * 1.5) + ' ' + arP(cy - s.h) + 'V' + arP(cy + s.h) + 'M' + arP(cx - s.w) + ' ' + arP(cy + (bh + st) * 1.5) + 'H' + arP(cx + s.w) + '" stroke="#F7F1E3" stroke-width="' + arP(st * 1.7) + '"/>';
    c += '<path d="M' + arP(cx - s.w * .8) + ' ' + arP(cy + s.h * .7) + 'L' + arP(cx + s.w * .8) + ' ' + arP(cy - s.h * .6) + '" stroke="#F7F1E3" stroke-width="' + arP(st * 1.4) + '"/>';
    c += '</g>';
    // A river along one side.
    c += '<path d="M' + arP(s.x - 20 * U) + ' ' + arP(s.y + s.h * .08) + 'C' + arP(s.x + s.w * .22) + ' ' + arP(s.y + s.h * .3) + ' ' + arP(s.x + s.w * .02) + ' ' + arP(s.y + s.h * .62) + ' ' + arP(s.x + s.w * .16) + ' ' + arP(s.y + s.h + 20 * U) + '" fill="none" stroke="#9DBCC6" stroke-width="' + arP(46 * U) + '"/>';
    c += '<path d="M' + arP(s.x - 20 * U) + ' ' + arP(s.y + s.h * .08) + 'C' + arP(s.x + s.w * .22) + ' ' + arP(s.y + s.h * .3) + ' ' + arP(s.x + s.w * .02) + ' ' + arP(s.y + s.h * .62) + ' ' + arP(s.x + s.w * .16) + ' ' + arP(s.y + s.h + 20 * U) + '" fill="none" stroke="#6E93A3" stroke-width="' + arP(2 * U) + '" stroke-dasharray="' + arP(10 * U) + ' ' + arP(8 * U) + '" opacity=".6"/>';
  }
  // A double border and a scale bar, like a printed sheet.
  c += '<rect x="' + arP(s.x + 16 * U) + '" y="' + arP(s.y + 16 * U) + '" width="' + arP(s.w - 32 * U) + '" height="' + arP(s.h - 32 * U) + '" fill="none" stroke="#2F3A4C" stroke-width="' + arP(2.2 * U) + '" opacity=".75"/>';
  c += '<rect x="' + arP(s.x + 24 * U) + '" y="' + arP(s.y + 24 * U) + '" width="' + arP(s.w - 48 * U) + '" height="' + arP(s.h - 48 * U) + '" fill="none" stroke="#2F3A4C" stroke-width="' + arP(.9 * U) + '" opacity=".6"/>';
  for (k = 0; k < 4; k++) c += '<rect x="' + arP(s.x + 48 * U + k * 34 * U) + '" y="' + arP(s.y + s.h - 62 * U) + '" width="' + arP(34 * U) + '" height="' + arP(7 * U) + '" fill="' + (k % 2 ? "#F3ECDD" : "#2F3A4C") + '" stroke="#2F3A4C" stroke-width="' + arP(1 * U) + '"/>';
  inner += '<g clip-path="url(#' + clip + ')">' + c + '</g>';
  var rim = '<path d="' + arTorn(s.x - 6 * U, s.y - 6 * U, s.w + 12 * U, s.h + 12 * U, 93, 3.6 * U) + '" fill="' + AR.rim + '"/>';
  return arCut('<g transform="rotate(-1.2 ' + arP(s.x + s.w / 2) + ' ' + arP(s.y + s.h / 2) + ')">' + inner + '</g>', '<g transform="rotate(-1.2 ' + arP(s.x + s.w / 2) + ' ' + arP(s.y + s.h / 2) + ')">' + rim + '</g>', [6, 9, .3]);
}
function arCompass(x, y, r) {
  var s = '<g transform="translate(' + arP(x) + ' ' + arP(y) + ')"><circle r="' + arP(r) + '" fill="none" stroke="#2F3A4C" stroke-width="' + arP(1.4 * U) + '" opacity=".7"/>';
  for (var k = 0; k < 4; k++) {
    var a = k * Math.PI / 2;
    s += '<path d="M0 0L' + arP(Math.cos(a - .25) * r * .3) + ' ' + arP(Math.sin(a - .25) * r * .3) + 'L' + arP(Math.cos(a) * r * .95) + ' ' + arP(Math.sin(a) * r * .95) + 'Z" fill="' + (k === 3 ? AR.blue : "#2F3A4C") + '"/>';
    s += '<path d="M0 0L' + arP(Math.cos(a + .25) * r * .3) + ' ' + arP(Math.sin(a + .25) * r * .3) + 'L' + arP(Math.cos(a) * r * .95) + ' ' + arP(Math.sin(a) * r * .95) + 'Z" fill="#F3ECDD" stroke="#2F3A4C" stroke-width="' + arP(.8 * U) + '"/>';
  }
  return s + '</g>';
}
/* The sea chart's lands: blobs from a seed, the same in the still and in the pins' drawing. */
function arLands(g) {
  var s = g.sheet;
  return [
    { cx: s.x + s.w * .3, cy: s.y + s.h * .62, r: Math.min(s.w, s.h) * .3, seed: 3 },
    { cx: s.x + s.w * .78, cy: s.y + s.h * .26, r: Math.min(s.w, s.h) * .2, seed: 8 }
  ];
}
function arBlobR(L, a) { return L.r * (1 + .17 * Math.sin(3 * a + L.seed) + .1 * Math.sin(5 * a + L.seed * 2.3) + .05 * Math.sin(11 * a + L.seed * .7)); }
function arBlob(L, sc) {
  var n = 72, pts = [];
  for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, r = arBlobR(L, a) * sc; pts.push([L.cx + Math.cos(a) * r, L.cy + Math.sin(a) * r]); }
  var d = "M" + arP((pts[0][0] + pts[n - 1][0]) / 2) + " " + arP((pts[0][1] + pts[n - 1][1]) / 2);
  for (i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n]; d += "Q" + arP(p[0]) + " " + arP(p[1]) + " " + arP((p[0] + q[0]) / 2) + " " + arP((p[1] + q[1]) / 2); }
  return d + "Z";
}
/* Where pins can go on a sheet: on land (sea chart) or at crossings (street plan), spread out. */
function arSpots(g, kind) {
  var s = g.sheet, out = [];
  if (kind === "chart") {
    arLands(g).forEach(function (L, i) {
      [[0, 0], [-.45, -.3], [.42, .25], [.1, .5], [-.3, .38]].forEach(function (o) { out.push({ x: L.cx + o[0] * L.r, y: L.cy + o[1] * L.r }); });
    });
  } else {
    var cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    [[0, 0], [1.6, -2.2], [-2.1, 2.4], [2.4, 2.1], [-1.2, -2.6]].forEach(function (o) { out.push({ x: cx + o[0] * 88 * U, y: cy + o[1] * 72 * U }); });
  }
  return out;
}

/* ---------- the stage ---------- */
function arSet() {
  var v = (D.variant || 0) % 6, g = arGeo(), dusk = v === 3;
  arDesk();
  if (v >= 1 && v <= 3) { arLayer(arSkySvg(g, dusk)); arClouds(g, dusk); }
  if (v === 2 || v === 3) { arLayer(arSkylineSvg(g, dusk)); arLayer(arStreetSvg(g, dusk)); }
  if (v === 4 || v === 5) arLayer(arSheetSvg(g, v === 5 ? "plan" : "chart"));
}

/* ---------- beats ---------- */
function archive(b) {
  switch (b.kind) {
    case "big": case "number": return arWord(b);
    case "world": return arWorld(b);
    case "map": return arMap(b);
    case "timeline": return arTimeline(b);
    case "pie": return arPie(b);
    case "height": return arHeight(b);
  }
  return null;
}

/* The phrase's word: huge navy serif, the words before it on a paper label, the words after it in italic. */
function arWord(b) {
  var g = arGeo(), W = D.W, H = D.H, dusk = b.variant === 3, num = b.kind === "number";
  var text = num ? b.value : b.text, tailText = num ? b.text : b.tail, ink = dusk ? AR.cream : AR.navy;
  var hero = el("div", "ar-hero");
  hero.style.color = ink; hero.textContent = text;
  hero.style.left = "0px"; hero.style.top = "0px";
  var px = g.word.px, size = fit(hero, g.word.w, px, px * .3);
  // Too long for one line at a third of the size: two lines, balanced.
  if (hero.getBoundingClientRect().width > g.word.w + 1) {
    hero.classList.add("two"); hero.style.width = g.word.w + "px";
    size = fitLines(hero, hero, 2, g.word.w, px * .72, px * .26);
  }
  if (!hero.classList.contains("two")) hero.style.width = "auto";
  var r = hero.getBoundingClientRect(), hw = r.width, hh = r.height;
  var hx = g.word.cx - hw / 2, hy = g.word.cy - hh / 2;
  // Where the ink is in its box (a serif's old-style figures reach under the baseline): the label sits on the top of
  // the letters, the line under their lowest point.
  var ink0 = hh * .12, ink1 = hh * .9;
  if (!hero.classList.contains("two")) {
    var cs = getComputedStyle(hero), cx2 = (arWord.c = arWord.c || document.createElement("canvas").getContext("2d"));
    cx2.font = cs.fontStyle + " " + cs.fontWeight + " " + size + "px " + cs.fontFamily;
    var m = cx2.measureText(text), base = (hh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    if (isFinite(base) && m.actualBoundingBoxAscent > 0) { ink0 = base - m.actualBoundingBoxAscent; ink1 = base + Math.max(m.actualBoundingBoxDescent, 0); }
  }
  // A number counting up keeps its final width, so it stays centred.
  if (num) hero.style.width = arP(hw) + "px";
  hero.style.left = arP(hx) + "px"; hero.style.top = arP(hy) + "px";
  if (dusk) hero.style.textShadow = "0 " + arP(3 * U) + "px " + arP(14 * U) + "px rgba(10,14,30,.45)";
  else hero.style.textShadow = "0 " + arP(2 * U) + "px 0 rgba(255,252,240,.35)";
  var parts = [];
  var kick = null, kx = 0, ky = 0;
  if (b.kicker) {
    kick = el("div", "ar-kick");
    kick.textContent = b.kicker;
    kick.style.fontSize = arP(Math.max(28 * U, Math.min(36 * U, size * .16))) + "px";
    kick.style.color = AR.navy;
    kick.style.background = "linear-gradient(180deg,#EFE1BC,#E3D0A2)";
    kick.style.clipPath = "polygon(0 6%,3% 0,30% 4%,62% 0,97% 3%,100% 12%,98% 55%,100% 94%,70% 100%,35% 96%,4% 100%,0 88%,2% 50%)";
    var kr = kick.getBoundingClientRect();
    kx = Math.max(W * .05, Math.min(hx + hw * .04, W * .95 - kr.width)); ky = hy + ink0 - kr.height - 4 * U;
    kick.style.left = arP(kx) + "px"; kick.style.top = arP(ky) + "px";
  }
  var tail = null, rule = null, tw = 0;
  if (tailText) {
    tail = el("div", "ar-tail");
    tail.textContent = tailText;
    tail.style.color = ink;
    tail.style.fontSize = arP(Math.max(32 * U, Math.min(64 * U, size * .27))) + "px";
    var tr = tail.getBoundingClientRect(); tw = tr.width;
    var tx = Math.max(W * .06, Math.min(hx + hw - tw - hw * .02, W * .94 - tw)), ty = hy + ink1 + 2 * U;
    tail.style.left = arP(tx) + "px"; tail.style.top = arP(ty) + "px";
    rule = el("div", "ar-rule");
    rule.style.background = dusk ? "#8FB0E8" : AR.blue;
    rule.style.left = arP(tx) + "px"; rule.style.top = arP(ty + tr.height + 4 * U) + "px"; rule.style.width = arP(Math.min(tw, 140 * U)) + "px"; rule.style.height = arP(4 * U) + "px";
  }
  var countTo = num && parseNum(text) && !/^(1[5-9]\d\d|20\d\d)s?$/.test(text) ? counter(hero, b, AR.count) : null;
  // It rises no nearer the top than the room above it allows (a wide frame has little).
  var riseMax = Math.max(0, Math.min(60 * U, ((kick ? ky : hy + ink0) - 30 * U) * .6));
  [hero, kick, tail, rule].forEach(function (e) { if (e) hide(e); });
  return function (t) {
    var l = life(t, b.start, b.end, .5, .16);
    if (!l) { [hero, kick, tail, rule].forEach(function (e) { if (e) hide(e); }); return ""; }
    var lt = l.t, out = 1 - l.q, k = "";
    // The label first (the words said before the word), then the word, then its line; all after the last word has gone
    // (it leaves within .1 s of this one's start), so two labels never cross.
    var hd = kick ? .18 : .1;
    // The whole word keeps rising slowly from the moment it lands until it goes, in whole pixels (a new frame only
    // every few, so the capture stays quick).
    var rise = -Math.min(Math.round(riseMax), Math.round(AR.rise * U * Math.max(0, lt - hd)));
    if (kick) {
      var pk = E.out(clamp((lt - .1) / .32));
      show(kick, r3(pk * l.q));
      kick.style.transform = "translate(" + arP(-26 * U * (1 - pk)) + "px," + arP(-8 * U * out + rise) + "px) rotate(" + arP(-1.8 - 4 * (1 - pk)) + "deg)";
      k += "k" + r3(pk);
    }
    var ph = E.out(clamp((lt - hd) / .46)), o = clamp((lt - hd) / .26);
    show(hero, r3(o * l.q));
    hero.style.transform = "translateY(" + arP(H * .014 * (1 - ph) - H * .008 * out + rise) + "px) scale(" + r3(1.035 - .035 * ph) + ")";
    k += "h" + r3(ph) + "," + r3(o);
    if (countTo) k += countTo(lt - hd);
    if (tail) {
      var pt = E.out(clamp((lt - hd - .22) / .34));
      show(tail, r3(pt * l.q));
      tail.style.transform = "translateY(" + arP(12 * U * (1 - pt) - H * .008 * out + rise) + "px)";
      var pr = E.inOut(clamp((lt - hd - .36) / .4));
      show(rule, r3(l.q * (pr > 0 ? 1 : 0)));
      rule.style.transform = "translateY(" + arP(-H * .008 * out + rise) + "px) scaleX(" + r3(pr) + ")";
      k += "t" + r3(pt) + "," + r3(pr);
    }
    return k + "r" + rise + "q" + r3(l.q);
  };
}

/* ---------- the world ---------- */
/* The things a line can bring into the world, each in a slot: sky (left, right, across), the horizon, the street. */
var AR_SLOT = { clock: "skyL", sun: "skyR", plane: "fly", tower: "mid", factory: "midR", cup: "strL", house: "strL", book: "strL", phone: "strR", coins: "strR", crowd: "row" };
function arClash(a, b) { return a === b || (a === "row" && (b === "strL" || b === "strR")) || (b === "row" && (a === "strL" || a === "strR")); }
function arWorld(b) {
  var g = arGeo(), steps = (b.items || []).slice().sort(function (x, y) { return x.at - y.at; }), parts = [];
  var sky = steps.some(function (s) { return s.text === "sky"; });
  // Whether the sky is dark at a time: the last dusk or day step before it says.
  var darkAt = function (t) { var d = false; steps.forEach(function (s) { if (s.at <= t + .01 && (s.text === "dusk" || s.text === "day")) d = s.text === "dusk"; }); return d; };
  // When each thing leaves: when another takes its place, when a third comes (the oldest goes; the tower stays), at
  // dusk (the city empties), or at the end. A plane is gone once it has crossed.
  var leaves = {}, up = [];
  steps.forEach(function (s, i) {
    up = up.filter(function (u) { return !(u.name === "plane" && s.at > u.at + 3.1); });
    if (s.text === "dusk" || s.text === "day") { up.forEach(function (u) { leaves[u.i] = s.at; }); up = []; return; }
    if (!AR_SLOT[s.text]) return;
    up = up.filter(function (u) { var c = arClash(AR_SLOT[u.name], AR_SLOT[s.text]); if (c) leaves[u.i] = s.at; return !c; });
    var free = up.filter(function (u) { return u.name !== "tower"; });
    if (up.length >= 2 && free.length) { leaves[free[0].i] = s.at; up.splice(up.indexOf(free[0]), 1); }
    up.push({ i: i, name: s.text, at: s.at });
  });
  // The sky and the city first, under what comes into them (the things stay in front when the stage takes over).
  steps.forEach(function (s) {
    if (s.text === "sky") parts.push(arBuildSky(g, s.at));
    else if (s.text === "city") parts.push(arBuildCity(g, s.at, !sky && b.value === "build"));
  });
  steps.forEach(function (s, i) {
    if (AR_SLOT[s.text]) parts.push(arThing(g, s.text, s.at, leaves[i] === undefined ? Infinity : leaves[i], darkAt(s.at)));
  });
  return function (t) {
    var k = [];
    for (var i = 0; i < parts.length; i++) { var s = parts[i](t, b); if (s) k.push(i + ":" + s); }
    return k.join("|");
  };
}
/* A piece flying in until its stage (the still under the drawing) takes over, then gone from the drawing. */
function arHold(t, at) { return t >= at - 1e-4 && t < at + AR.release; }
function arBuildSky(g, at) {
  var sky = arLayer(arSkySvg(g, false)), clouds = arClouds(g, false), drop = g.sky.y + g.sky.h + 40 * U;
  return function (t) {
    if (!arHold(t, at)) { hide(sky); clouds.forEach(hide); return ""; }
    var p = E.out5(clamp((t - at) / (AR.build - .12)));
    show(sky, 1);
    sky.style.transform = "translateY(" + arP(-drop * (1 - p)) + "px) rotate(" + arP(-2.2 * (1 - p)) + "deg)";
    var k = "s" + r3(p);
    clouds.forEach(function (c, i) {
      var q = clamp((t - at - .38 - i * .08) / .4), e = E.backS(q);
      show(c, r3(E.out(q)));
      c.style.transform = "scale(" + r3(.55 + .45 * e) + ")";
      k += "c" + r3(q);
    });
    return k;
  };
}
function arBuildCity(g, at, withSky) {
  var skyF = withSky ? arBuildSky(g, at) : null;
  var wrap = el("div", ""); wrap.style.left = "0px"; wrap.style.top = "0px"; wrap.style.width = D.W + "px"; wrap.style.height = arP(g.horizon + D.H * .012) + "px"; wrap.style.overflow = "hidden";
  var line = arLayer(arSkylineSvg(g, false), wrap), street = arLayer(arStreetSvg(g, false)), rise = g.horizon - g.air.y + 30 * U, slide = D.H - g.street.y + 40 * U;
  var d0 = withSky ? .3 : 0;
  return function (t) {
    var k = skyF ? skyF(t) : "";
    if (!arHold(t, at)) { hide(wrap); hide(street); return k; }
    var ps = E.out5(clamp((t - at - d0) / .58)), pl = E.out5(clamp((t - at - d0 - .14) / .58));
    show(street, ps > 0 ? 1 : 0); show(wrap, pl > 0 ? 1 : 0);
    street.style.transform = "translateY(" + arP(slide * (1 - ps)) + "px)";
    line.style.transform = "translateY(" + arP(rise * (1 - pl)) + "px)";
    return k + "l" + r3(pl) + "s" + r3(ps);
  };
}

/* The things, drawn in local units, each in its slot's box. */
function arThingSvg(name, dusk) {
  var o = AR.rim, s = "";
  switch (name) {
    case "tower": {
      var tiers = [[10, 430, 180, 130], [30, 250, 140, 182], [52, 138, 96, 114], [72, 72, 56, 68]], stone = dusk ? ["#8C8299", "#625A72"] : ["#D9C9A5", "#A8946D"];
      var rim = "";
      tiers.forEach(function (r) { rim += '<rect x="' + (r[0] - 6) + '" y="' + (r[1] - 6) + '" width="' + (r[2] + 12) + '" height="' + (r[3] + 12) + '" fill="' + o + '"/>'; });
      rim += '<path d="M100 -6L112 78H88Z" fill="' + o + '"/>';
      var gid = arId("g");
      s = '<defs><linearGradient id="' + gid + '" x1="0" x2="1"><stop offset="0" stop-color="' + stone[0] + '"/><stop offset=".55" stop-color="' + stone[0] + '"/><stop offset=".56" stop-color="' + stone[1] + '"/><stop offset="1" stop-color="' + stone[1] + '"/></linearGradient></defs>';
      tiers.forEach(function (r) {
        s += '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" fill="url(#' + gid + ')"/>';
        for (var x = r[0] + 8; x < r[0] + r[2] - 4; x += 9) s += '<path d="M' + x + ' ' + (r[1] + 6) + 'V' + (r[1] + r[3] - 4) + '" stroke="' + (dusk ? "#F2C66C" : "#7C6A4E") + '" stroke-width="3" stroke-dasharray="7 5" opacity="' + (dusk ? ".7" : ".55") + '"/>';
      });
      s += '<path d="M100 0L108 74H92Z" fill="' + stone[1] + '"/>';
      return { svg: arCut(s, rim, [4, 6, .3]), vw: 200, vh: 560 };
    }
    case "plane": {
      var body = "#EFE8D8";
      var rimP = '<path d="M14 66 Q20 44 70 42 L300 38 Q340 40 352 58 Q340 76 300 78 L70 80 Q20 80 14 66Z" fill="' + o + '" stroke="' + o + '" stroke-width="12" stroke-linejoin="round"/><path d="M40 42 L18 6 H54 L92 42Z" fill="' + o + '" stroke="' + o + '" stroke-width="12" stroke-linejoin="round"/><path d="M150 74 L250 74 L214 118 L170 118Z" fill="' + o + '" stroke="' + o + '" stroke-width="12" stroke-linejoin="round"/>';
      s = '<path d="M40 42 L18 6 H54 L92 42Z" fill="' + body + '" stroke="#2A2E38" stroke-width="2"/><path d="M26 14 H52" stroke="' + AR.blue + '" stroke-width="6"/>';
      s += '<path d="M14 66 Q20 44 70 42 L300 38 Q340 40 352 58 Q340 76 300 78 L70 80 Q20 80 14 66Z" fill="' + body + '" stroke="#2A2E38" stroke-width="2"/>';
      s += '<path d="M30 62 L330 56" stroke="' + AR.blue + '" stroke-width="7"/>';
      for (var w = 0; w < 11; w++) s += '<circle cx="' + (96 + w * 18) + '" cy="50" r="4.2" fill="#2A3550"/>';
      s += '<path d="M300 44 Q330 46 340 56 L304 56Z" fill="#9FB6C8" stroke="#2A2E38" stroke-width="1.5"/>';
      s += '<path d="M150 74 L250 74 L214 118 L170 118Z" fill="#D8CDB5" stroke="#2A2E38" stroke-width="2"/>';
      s += '<ellipse cx="356" cy="58" rx="5" ry="30" fill="#5A5E66" opacity=".35"/><circle cx="352" cy="58" r="6" fill="#2A2E38"/>';
      return { svg: arCut(s, rimP, [6, 7, .25]), vw: 370, vh: 124 };
    }
    case "house": {
      var rimH = '<path d="M14 104 L120 14 L226 104 V214 H14Z" fill="' + o + '" stroke="' + o + '" stroke-width="12" stroke-linejoin="round"/>';
      s = '<rect x="32" y="96" width="176" height="112" fill="' + (dusk ? "#8E7F8A" : "#E7D4AC") + '" stroke="#4A3A2C" stroke-width="2"/>';
      s += '<path d="M14 104 L120 14 L226 104Z" fill="' + (dusk ? "#5C3A3A" : "#8E3B2E") + '" stroke="#3A2620" stroke-width="2"/><rect x="160" y="34" width="20" height="44" fill="#6E4A3A"/>';
      for (var r = 0; r < 4; r++) s += '<path d="M' + (44 + r * 12) + ' ' + (96 - r * 10) + 'H' + (196 - r * 12) + '" stroke="#6E2A20" stroke-width="2" opacity=".6"/>';
      s += '<rect x="102" y="140" width="36" height="68" fill="' + AR.navy + '"/><circle cx="130" cy="176" r="3" fill="#D9B45A"/>';
      [[48, 124], [158, 124]].forEach(function (p) { s += '<rect x="' + p[0] + '" y="' + p[1] + '" width="36" height="34" fill="' + (dusk ? "#F2C66C" : "#BFD2E0") + '" stroke="#4A3A2C" stroke-width="3"/><path d="M' + (p[0] + 18) + ' ' + p[1] + 'v34M' + p[0] + ' ' + (p[1] + 17) + 'h36" stroke="#4A3A2C" stroke-width="2"/>'; });
      return { svg: arCut(s, rimH, [5, 6, .3]), vw: 240, vh: 220 };
    }
    case "factory": {
      var rimF = '<path d="M10 222 V110 L70 80 V110 L130 80 V110 L190 80 V110 L250 80 V50 H272 V18 H296 V110 L330 110 V222Z" fill="' + o + '" stroke="' + o + '" stroke-width="12" stroke-linejoin="round"/>';
      s = '<path d="M10 222 V110 L70 80 V110 L130 80 V110 L190 80 V110 L250 80 V110 H330 V222Z" fill="' + (dusk ? "#6A4A4E" : "#A6553A") + '" stroke="#4A2A20" stroke-width="2"/>';
      s += '<rect x="250" y="18" width="24" height="94" fill="' + (dusk ? "#5A3E42" : "#8C4A35") + '" stroke="#4A2A20" stroke-width="2"/><rect x="250" y="30" width="24" height="8" fill="#E8DCC4"/><rect x="284" y="46" width="20" height="66" fill="' + (dusk ? "#5A3E42" : "#8C4A35") + '" stroke="#4A2A20" stroke-width="2"/>';
      for (var c = 0; c < 6; c++) for (var rr = 0; rr < 2; rr++) s += '<rect x="' + (24 + c * 50) + '" y="' + (130 + rr * 44) + '" width="30" height="28" fill="' + (dusk ? "#F2C66C" : "#E9DDC2") + '" stroke="#4A2A20" stroke-width="2"/>';
      return { svg: arCut(s, rimF, [5, 6, .3]), vw: 340, vh: 230 };
    }
    case "coins": {
      var stacks = [[40, 5], [110, 8], [180, 11]], rimC = "", gold = "#D7A43D";
      stacks.forEach(function (st) { rimC += '<rect x="' + (st[0] - 36) + '" y="' + (206 - st[1] * 15 - 22) + '" width="72" height="' + (st[1] * 15 + 40) + '" rx="30" fill="' + o + '"/>'; });
      stacks.forEach(function (st) {
        for (var k = 0; k < st[1]; k++) {
          var y = 200 - k * 15;
          s += '<path d="M' + (st[0] - 30) + ' ' + y + 'v-10a30 9 0 0 1 60 0v10a30 9 0 0 1 -60 0z" fill="' + (k % 2 ? "#C9922E" : gold) + '" stroke="#8A6420" stroke-width="1.5"/>';
        }
        s += '<ellipse cx="' + st[0] + '" cy="' + (190 - (st[1] - 1) * 15) + '" rx="30" ry="9" fill="#EAC56B" stroke="#8A6420" stroke-width="1.5"/>';
      });
      return { svg: arCut(s, rimC, [4, 5, .3]), vw: 220, vh: 224 };
    }
    case "clock": {
      var rimK = '<circle cx="110" cy="110" r="108" fill="' + o + '"/>';
      s = '<circle cx="110" cy="110" r="100" fill="#B08A4A"/><circle cx="110" cy="110" r="88" fill="#F5EEDC" stroke="' + AR.navy + '" stroke-width="4"/>';
      for (var tk = 0; tk < 60; tk++) { var a = tk / 60 * Math.PI * 2, r1 = tk % 5 ? 80 : 72; s += '<path d="M' + arP(110 + Math.cos(a) * r1) + ' ' + arP(110 + Math.sin(a) * r1) + 'L' + arP(110 + Math.cos(a) * 84) + ' ' + arP(110 + Math.sin(a) * 84) + '" stroke="' + AR.navy + '" stroke-width="' + (tk % 5 ? 1.5 : 4) + '"/>'; }
      return { svg: arCut(s, rimK, [5, 6, .3]), vw: 220, vh: 220, hands: true };
    }
    case "sun": {
      var moon = dusk, rimS = moon ? '<circle cx="120" cy="120" r="76" fill="' + o + '"/>' : "";
      if (!moon) {
        var star = [];
        for (var rk = 0; rk < 24; rk++) { var rr = rk % 2 ? 72 : 118, ka = (rk / 24) * Math.PI * 2; star.push(arP(120 + Math.cos(ka) * rr) + " " + arP(120 + Math.sin(ka) * rr)); }
        rimS = '<path d="M' + star.join("L") + 'Z" fill="' + o + '" stroke="' + o + '" stroke-width="10" stroke-linejoin="round"/>';
      }
      if (moon) s = '<circle cx="120" cy="120" r="68" fill="#F1E6C8"/><circle cx="98" cy="104" r="12" fill="#DCCFAE"/><circle cx="140" cy="138" r="9" fill="#DCCFAE"/><circle cx="132" cy="92" r="6" fill="#DCCFAE"/>';
      else {
        for (var ry = 0; ry < 12; ry++) { var ra = ry / 12 * Math.PI * 2; s += '<path d="M' + arP(120 + Math.cos(ra - .13) * 66) + ' ' + arP(120 + Math.sin(ra - .13) * 66) + 'L' + arP(120 + Math.cos(ra) * 110) + ' ' + arP(120 + Math.sin(ra) * 110) + 'L' + arP(120 + Math.cos(ra + .13) * 66) + ' ' + arP(120 + Math.sin(ra + .13) * 66) + 'Z" fill="#F2C24F"/>'; }
        s = '<g class="rays">' + s + '</g><circle cx="120" cy="120" r="64" fill="#EFA33A"/><circle cx="120" cy="120" r="64" fill="none" stroke="#D9862A" stroke-width="3"/>';
      }
      return { svg: arCut(s, rimS, [5, 6, .25]), vw: 240, vh: 240 };
    }
    case "phone": {
      var rimPh = '<rect x="0" y="0" width="172" height="318" rx="34" fill="' + o + '"/>';
      s = '<rect x="8" y="8" width="156" height="302" rx="28" fill="#1E2433"/><rect x="18" y="22" width="136" height="274" rx="16" fill="' + (dusk ? "#7FA2D8" : "#CFE0EE") + '"/>';
      s += '<rect x="62" y="14" width="48" height="8" rx="4" fill="#0E121A"/>';
      for (var ti = 0; ti < 3; ti++) for (var tj = 0; tj < 4; tj++) s += '<rect x="' + (30 + ti * 40) + '" y="' + (128 + tj * 40) + '" width="28" height="28" rx="7" fill="' + ["#2D5DA8", "#C4473A", "#D9A441", "#4E7A5A"][(ti + tj) % 4] + '" opacity=".85"/>';
      return { svg: arCut(s, rimPh, [6, 8, .32]), vw: 172, vh: 318, ping: true };
    }
    case "cup": {
      var rimU = '<path d="M30 70 H170 V160 Q170 206 100 206 Q30 206 30 160Z" fill="' + o + '" stroke="' + o + '" stroke-width="14" stroke-linejoin="round"/><circle cx="182" cy="118" r="30" fill="' + o + '"/><ellipse cx="100" cy="210" rx="96" ry="16" fill="' + o + '"/>';
      s = '<ellipse cx="100" cy="210" rx="88" ry="11" fill="#EDE6D6" stroke="#4A3A2C" stroke-width="2"/>';
      s += '<path d="M168 98 q36 0 36 22 t-38 24" fill="none" stroke="#F2EDE3" stroke-width="12"/><path d="M168 98 q36 0 36 22 t-38 24" fill="none" stroke="#4A3A2C" stroke-width="2"/>';
      s += '<path d="M30 70 H170 V160 Q170 206 100 206 Q30 206 30 160Z" fill="#F2EDE3" stroke="#4A3A2C" stroke-width="2"/><rect x="30" y="104" width="140" height="16" fill="' + AR.blue + '"/>';
      s += '<ellipse cx="100" cy="72" rx="68" ry="9" fill="#6B4A32"/>';
      s += '<path class="steam" d="M78 54 q-14 -16 0 -30 t0 -28 M104 56 q-14 -18 0 -34 t0 -24 M128 54 q-12 -14 0 -28" fill="none" stroke="#FBF8F1" stroke-width="7" stroke-linecap="round" opacity=".9"/>';
      return { svg: arCut(s, rimU, [5, 6, .28]), vw: 220, vh: 230 };
    }
    case "book": {
      var rimB = '<path d="M6 40 Q70 14 140 40 Q210 14 274 40 V190 Q210 166 140 190 Q70 166 6 190Z" fill="' + o + '" stroke="' + o + '" stroke-width="14" stroke-linejoin="round"/>';
      s = '<path d="M14 50 Q72 26 140 48 V188 Q72 166 14 186Z" fill="#F6EFDF" stroke="#3A3226" stroke-width="2"/><path d="M266 50 Q208 26 140 48 V188 Q208 166 266 186Z" fill="#F1E8D4" stroke="#3A3226" stroke-width="2"/>';
      for (var ln = 0; ln < 8; ln++) s += '<path d="M' + 30 + ' ' + (66 + ln * 14) + ' q46 -10 96 2 M' + 154 + ' ' + (68 + ln * 14) + ' q46 -12 96 -2" fill="none" stroke="#8A7D68" stroke-width="2.4" opacity=".7"/>';
      s += '<path d="M6 190 Q70 170 140 196 Q210 170 274 190" fill="none" stroke="' + AR.navy + '" stroke-width="8"/>';
      return { svg: arCut(s, rimB, [5, 6, .28]), vw: 280, vh: 204 };
    }
  }
  return null;
}
/* One person of the crowd (local 60 x 150). */
function arPersonSvg(i) {
  var cols = ["#3B4A6B", "#8C4A35", "#556B5A", "#B08A4A", "#6E5A7E", "#2D5DA8", "#9C6446"], c = cols[i % cols.length], h = 112 + rnd(i * 3.7) * 30;
  var top = 150 - h;
  // A head, and shoulders down to the ground: a figure cut from a magazine crowd.
  var shape = function (grow, fill) {
    var y = top + 29 - grow;
    return '<circle cx="30" cy="' + arP(top + 13) + '" r="' + arP(12 + grow) + '" fill="' + fill + '"/>' +
      '<path d="M' + arP(5 - grow) + ' ' + arP(150 + grow) + 'V' + arP(y + 22) + 'Q' + arP(5 - grow) + ' ' + arP(y) + ' 30 ' + arP(y) + 'Q' + arP(55 + grow) + ' ' + arP(y) + ' ' + arP(55 + grow) + ' ' + arP(y + 22) + 'V' + arP(150 + grow) + 'Z" fill="' + fill + '"/>';
  };
  var skin = ["#E7C9A6", "#C99B74", "#8E6447", "#F0D5B8", "#B07F5C"][i % 5];
  var inner = shape(0, c).replace(/<circle[^>]*>/, '<circle cx="30" cy="' + arP(top + 13) + '" r="12" fill="' + skin + '"/>') +
    '<path d="M22 ' + arP(top + 29) + 'L30 ' + arP(top + 42) + 'L38 ' + arP(top + 29) + 'Z" fill="#F4EEE2" opacity=".85"/>';
  return arCut(inner, shape(4, AR.rim), [3, 3, .25]);
}
/* Where a thing sits (its box in the frame) for its slot. */
function arSlotBox(g, name, vw, vh) {
  var W = g.W, H = g.H, sc, w, h;
  if (name === "tower") { h = (g.horizon - g.air.y + g.air.h * .62); w = h * vw / vh; return { x: W * .5 - w / 2, y: g.horizon + H * .006 - h, w: w, h: h }; }
  if (name === "factory") { w = (g.wide ? .18 : .3) * W; h = w * vh / vw; return { x: W * (g.wide ? .76 : .8) - w / 2, y: g.horizon + H * .004 - h, w: w, h: h }; }
  if (name === "plane") { w = (g.wide ? .2 : .36) * W; h = w * vh / vw; return { x: W * .5 - w / 2, y: g.air.y + g.air.h * .15 - h / 2, w: w, h: h }; }
  if (name === "clock" || name === "sun") { h = g.air.h * (name === "sun" ? 1.18 : 1.06); w = h * vw / vh; return { x: W * (name === "sun" ? .8 : .2) - w / 2, y: g.air.y + g.air.h * .5 - h / 2 - g.air.h * .08, w: w, h: h }; }
  sc = g.wide ? .14 : .25;
  if (name === "phone") sc = g.wide ? .09 : .16;
  w = sc * W; h = w * vh / vw;
  var base = g.street.b - (g.street.b - g.street.y) * .1;
  return { x: W * (AR_SLOT[name] === "strL" ? (g.wide ? .16 : .25) : (g.wide ? .84 : .76)) - w / 2, y: base - h, w: w, h: h };
}
function arThing(g, name, at, leave, dusk) {
  var parts = [], k;
  if (name === "crowd") {
    var n = g.wide ? 13 : 9, pw = (g.wide ? .045 : .075) * g.W, ph = pw * 2.5, x0 = g.W / 2 - n * pw * .55, base = g.street.b - (g.street.b - g.street.y) * .06;
    for (k = 0; k < n; k++) parts.push({ e: arBox(x0 + k * pw * 1.1, base - ph, pw, ph, 60, 150, arPersonSvg(k)), d: rnd(k * 5.1) * .3 });
    parts.forEach(function (p) { p.e.style.transformOrigin = "50% 100%"; hide(p.e); });
    return function (t, b) {
      var l = life(t, at, Math.min(leave, b.end), .5, .3);
      if (!l) { parts.forEach(function (p) { hide(p.e); }); return ""; }
      var s = "";
      parts.forEach(function (p) { var q = clamp((l.t - p.d) / .32); show(p.e, r3(E.out(q) * l.q)); p.e.style.transform = "translateY(" + arP(30 * U * (1 - E.backS(q))) + "px)"; s += r3(q); });
      return "cr" + s + "q" + r3(l.q);
    };
  }
  var d = arThingSvg(name, dusk);
  if (!d) return function () { return ""; };
  var box = arSlotBox(g, name, d.vw, d.vh), wrap = null, e;
  if (name === "tower" || name === "factory") {
    // Rising from behind the street: cut at the horizon.
    wrap = el("div", ""); wrap.style.left = "0px"; wrap.style.top = "0px"; wrap.style.width = D.W + "px"; wrap.style.height = arP(g.street.y + 6 * U) + "px"; wrap.style.overflow = "hidden";
    e = arBox(box.x, box.y, box.w, box.h, d.vw, d.vh, d.svg, wrap);
  } else e = arBox(box.x, box.y, box.w, box.h, d.vw, d.vh, d.svg);
  var hands = null;
  if (d.hands) {
    hands = el("div", "ar-abs", e); hands.style.left = "0px"; hands.style.top = "0px"; hands.style.width = "100%"; hands.style.height = "100%";
    hands.innerHTML = '<svg width="100%" height="100%" viewBox="0 0 220 220"><path class="hh" d="M110 110V62" stroke="' + AR.navy + '" stroke-width="9" stroke-linecap="round"/><path class="mh" d="M110 110V40" stroke="' + AR.navy + '" stroke-width="5" stroke-linecap="round"/><circle cx="110" cy="110" r="8" fill="' + AR.blue + '"/></svg>';
  }
  var ping = null;
  if (d.ping) {
    ping = el("div", "ar-tag ar-abs", e); ping.textContent = "1 new"; ping.style.fontSize = arP(box.w * .1) + "px"; ping.style.background = AR.blue; ping.style.color = "#fff";
    ping.style.left = arP(box.w * .12) + "px"; ping.style.top = arP(box.h * .12) + "px";
  }
  var host = wrap || e;
  hide(host);
  e.style.transformOrigin = name === "clock" ? "50% 0%" : name === "sun" ? "50% 50%" : "50% 100%";
  return function (t, b) {
    var l = life(t, at, Math.min(leave, b.end), .6, .32);
    if (!l) { hide(host); return ""; }
    var lt = l.t, s = name + r3(l.q);
    show(host, r3(l.q));
    if (wrap) show(e, 1);
    if (name === "tower" || name === "factory") {
      var p = E.out5(clamp(lt / (name === "tower" ? 1.15 : .8)));
      e.style.transform = "translateY(" + arP(box.h * 1.04 * (1 - p)) + "px)";
      s += r3(p);
    } else if (name === "plane") {
      var f = clamp(lt / 3.1), x = (-.45 + 1.62 * (f * .15 + E.inOut(f) * .85)) * g.W - (box.x + box.w / 2) + g.W * .0;
      e.style.transform = "translate(" + arP(x) + "px," + arP(Math.sin(lt * 3.1) * 5 * U - f * 22 * U) + "px) rotate(" + arP(-2 - Math.sin(lt * 2.3) * 1.2) + "deg)";
      show(host, f >= 1 ? 0 : r3(l.q));
      s += r3(f);
      if (f >= 1) return "plane-gone";
    } else if (name === "clock") {
      var sw = clamp(lt / 1.4), rot = 16 * Math.exp(-3.6 * lt) * Math.cos(8.5 * lt) * (sw < 1 ? 1 : 0), op = E.out(clamp(lt / .2));
      e.style.transform = "translateY(" + arP(-40 * U * (1 - E.out(clamp(lt / .35)))) + "px) rotate(" + arP(rot) + "deg)";
      show(host, r3(op * l.q));
      var hp = E.out(clamp((lt - .1) / 1.1));
      hands.querySelector(".mh").setAttribute("transform", "rotate(" + arP(360 * 1.2 * hp) + " 110 110)");
      hands.querySelector(".hh").setAttribute("transform", "rotate(" + arP(-60 + 90 * hp) + " 110 110)");
      s += r3(sw) + "," + r3(hp);
    } else if (name === "sun") {
      var ps = E.out(clamp(lt / .7));
      e.style.transform = "translateY(" + arP(50 * U * (1 - ps)) + "px) rotate(" + arP(-24 * (1 - ps)) + "deg)";
      s += r3(ps);
    } else {
      var pp = clamp(lt / .5), eb = E.backS(pp);
      e.style.transform = "translateY(" + arP(26 * U * (1 - eb)) + "px) scale(" + r3(.7 + .3 * eb) + ") rotate(" + arP((name === "phone" ? 6 : name === "book" ? -4 : 2) * (2 - eb)) + "deg)";
      show(host, r3(E.out(clamp(lt / .2)) * l.q));
      s += r3(pp);
      if (ping) { var pg = E.backS(clamp((lt - .5) / .3)); show(ping, r3(clamp((lt - .5) / .1))); ping.style.transform = "scale(" + r3(pg) + ")"; s += "p" + r3(pg); }
    }
    return s;
  };
}

/* ---------- map: pins, labels, a route ---------- */
function arMap(b) {
  var g = arGeo(), kind = b.value === "plan" ? "plan" : "chart", spots = arSpots(g, kind), marks = (b.items && b.items.length ? b.items : [{ text: b.text, at: b.start + .5 }]).slice(0, 4);
  var used = [], pins = [];
  marks.forEach(function (m, i) {
    // The spot farthest from the pins already placed (the first: the sheet's first spot).
    var best = spots[0], far = -1;
    spots.forEach(function (p) {
      if (used.indexOf(p) >= 0) return;
      var dmin = used.length ? Math.min.apply(null, used.map(function (u) { return Math.hypot(u.x - p.x, u.y - p.y); })) : (p === spots[0] ? 1e9 : 0);
      if (dmin > far) { far = dmin; best = p; }
    });
    used.push(best);
    var size = 60 * U, pin = arBox(best.x - size / 2, best.y - size * 1.3, size, size * 1.3, 40, 52, '<defs>' + arShadow(arId("f"), 3, 3, .35) + '</defs><path d="M20 50 C20 50 3 30 3 18 A17 17 0 1 1 37 18 C37 30 20 50 20 50Z" fill="' + AR.blue + '" stroke="#FBF8F1" stroke-width="3"/><circle cx="20" cy="18" r="6.5" fill="#FBF8F1"/>');
    pin.style.transformOrigin = "50% 100%";
    var tag = el("div", "ar-tag"); tag.textContent = m.text; tag.style.fontSize = arP(27 * U) + "px"; tag.style.background = AR.cream; tag.style.color = AR.navy; tag.style.border = arP(2 * U) + "px solid " + AR.navy;
    var tr = tag.getBoundingClientRect(), right = best.x + size * .7 + tr.width < g.sheet.x + g.sheet.w - 20 * U;
    tag.style.left = arP(right ? best.x + size * .62 : best.x - size * .62 - tr.width) + "px"; tag.style.top = arP(best.y - size * 1.05 - tr.height / 2) + "px";
    tag.style.transformOrigin = right ? "0 50%" : "100% 50%";
    var ring = el("div", ""); ring.style.left = arP(best.x - 40 * U) + "px"; ring.style.top = arP(best.y - 40 * U) + "px"; ring.style.width = ring.style.height = arP(80 * U) + "px"; ring.style.borderRadius = "50%"; ring.style.border = arP(3 * U) + "px solid " + AR.blue;
    [pin, tag, ring].forEach(hide);
    pins.push({ p: best, pin: pin, tag: tag, ring: ring, at: m.at });
  });
  // The routes: dashes along a curve from each pin to the next, shown as far as it has drawn.
  var routes = [];
  for (var i = 1; i < pins.length; i++) {
    var a = pins[i - 1].p, c = pins[i].p, mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1;
    var cx = mx - dy / L * L * .28, cy = my + dx / L * L * .28 - L * .1, n = Math.max(6, Math.round(L / (24 * U))), segs = "";
    var svg = '<svg width="' + D.W + '" height="' + D.H + '">';
    for (var s = 0; s < n; s++) {
      var t0 = (s + .15) / n, t1 = (s + .65) / n, P = function (t) { var u = 1 - t; return [u * u * a.x + 2 * u * t * cx + t * t * c.x, u * u * a.y + 2 * u * t * cy + t * t * c.y]; }, p0 = P(t0), p1 = P(t1);
      svg += '<path data-k="' + s + '" d="M' + arP(p0[0]) + ' ' + arP(p0[1]) + 'L' + arP(p1[0]) + ' ' + arP(p1[1]) + '" stroke="' + AR.navy + '" stroke-width="' + arP(4.5 * U) + '" stroke-linecap="round"/>';
    }
    var rd = el("div", "ar-full"); rd.innerHTML = svg + '</svg>';
    // Under the pins and their tags.
    root.insertBefore(rd, pins[0].pin);
    routes.push({ e: rd, dashes: [].slice.call(rd.querySelectorAll("path")), from: pins[i - 1].at + .25, to: pins[i].at - .02 });
    hide(rd);
  }
  return function (t) {
    var l = life(t, b.start, b.end, .3, .3);
    if (!l) { pins.forEach(function (p) { hide(p.pin); hide(p.tag); hide(p.ring); }); routes.forEach(function (r) { hide(r.e); }); return ""; }
    var k = "q" + r3(l.q);
    routes.forEach(function (r, i) {
      var p = clamp((t - r.from) / Math.max(.35, r.to - r.from)), shown = Math.ceil(p * r.dashes.length - 1e-6);
      if (p <= 0) { hide(r.e); return; }
      show(r.e, r3(l.q));
      r.dashes.forEach(function (d, j) { d.style.visibility = j < shown ? "visible" : "hidden"; });
      k += "r" + i + "," + shown;
    });
    pins.forEach(function (p, i) {
      var lt = t - p.at, pd = clamp(lt / .42);
      if (lt < 0) { hide(p.pin); hide(p.tag); hide(p.ring); return; }
      show(p.pin, r3(l.q));
      p.pin.style.transform = "translateY(" + arP(-70 * U * (1 - E.out5(pd))) + "px) scale(" + r3(1 + .12 * Math.sin(Math.PI * clamp((lt - .3) / .25))) + "," + r3(1 - .1 * Math.sin(Math.PI * clamp((lt - .3) / .25))) + ")";
      var tg = E.backS(clamp((lt - .32) / .3));
      show(p.tag, r3(clamp((lt - .32) / .12) * l.q));
      p.tag.style.transform = "scale(" + r3(.6 + .4 * tg) + ")";
      var rp = clamp((lt - .34) / .8);
      if (rp > 0 && rp < 1) { show(p.ring, r3((1 - rp) * .8 * l.q)); p.ring.style.transform = "scale(" + r3(.3 + rp * 1.4) + ")"; } else hide(p.ring);
      k += "p" + i + "," + r3(pd) + "," + r3(tg) + "," + r3(rp);
    });
    return k;
  };
}

/* ---------- timeline: a paper strip, the decades, a blue bar running to each year ---------- */
function arTimeline(b) {
  var g = arGeo(), s = g.strip, marks = (b.items || []).slice(0, 5), range = /^(\d{4})\D(\d{4})$/.exec(b.value || ""), lo = range ? +range[1] : 0, hi = range ? +range[2] : 0;
  // A strip of paper: the caption on its top line, the ruler under it, the year (or the step) riding the bar's end.
  var card = arBox(s.x - 10 * U, s.y - 10 * U, s.w + 20 * U, s.h + 20 * U, s.w + 20 * U, s.h + 20 * U, arCut('<path d="' + arTorn(10 * U, 10 * U, s.w, s.h, 131, 3 * U, "lr") + '" fill="#F5F0E4"/>', '<path d="' + arTorn(6 * U, 6 * U, s.w + 8 * U, s.h + 8 * U, 137, 4 * U, "lr") + '" fill="' + AR.rim + '"/>', [4, 6, .3]));
  var x0 = s.x + s.w * .07, x1 = s.x + s.w * .93, ly = s.y + s.h * .64, small = arP(22 * U) + "px";
  var pos = function (i, text) { return range && /^\d{4}$/.test(text) ? x0 + (x1 - x0) * clamp((+text - lo) / Math.max(1, hi - lo)) : x0 + (x1 - x0) * (marks.length > 1 ? i / (marks.length - 1) : 1); };
  var ruler = '<svg width="' + D.W + '" height="' + D.H + '"><path d="M' + arP(x0) + ' ' + arP(ly) + 'H' + arP(x1) + '" stroke="' + AR.navy + '" stroke-width="' + arP(3 * U) + '" stroke-linecap="round"/>';
  var labels = [];
  if (range) {
    var step = hi - lo > 80 ? 20 : 10;
    for (var y = lo; y <= hi; y += step / 2) {
      var tx = x0 + (x1 - x0) * (y - lo) / (hi - lo), big = (y - lo) % step === 0;
      ruler += '<path d="M' + arP(tx) + ' ' + arP(ly - (big ? 14 : 8) * U) + 'V' + arP(ly + (big ? 14 : 8) * U) + '" stroke="' + AR.navy + '" stroke-width="' + arP((big ? 3 : 2) * U) + '"/>';
      if (big) labels.push({ x: tx, text: String(y) });
    }
  } else marks.forEach(function (m, i) {
    var tx = pos(i, m.text);
    ruler += '<circle cx="' + arP(tx) + '" cy="' + arP(ly) + '" r="' + arP(9 * U) + '" fill="#F5F0E4" stroke="' + AR.navy + '" stroke-width="' + arP(3 * U) + '"/>';
    labels.push({ x: tx, text: m.text });
  });
  var rul = el("div", "ar-full"); rul.innerHTML = ruler + '</svg>';
  var tags = labels.map(function (L) {
    var e = el("div", "ar-num"); e.textContent = L.text; e.style.fontSize = small; e.style.color = AR.navy; e.style.opacity = .8;
    fit(e, (x1 - x0) / Math.max(2, labels.length) - 8 * U, 22 * U, 14 * U);
    var r = e.getBoundingClientRect();
    e.style.left = arP(Math.max(s.x + 6 * U, Math.min(s.x + s.w - r.width - 6 * U, L.x - r.width / 2))) + "px"; e.style.top = arP(ly + 22 * U) + "px";
    return e;
  });
  var bar = el("div", ""); bar.style.left = arP(x0) + "px"; bar.style.top = arP(ly - 8 * U) + "px"; bar.style.height = arP(16 * U) + "px"; bar.style.width = arP(x1 - x0) + "px"; bar.style.background = AR.blue; bar.style.transformOrigin = "0 50%"; bar.style.borderRadius = arP(8 * U) + "px";
  var now = el("div", "ar-year"); now.style.fontSize = arP(Math.min(64 * U, s.h * .4)) + "px"; now.style.color = AR.navy;
  var flag = el("div", ""); flag.style.width = arP(4 * U) + "px"; flag.style.height = arP(s.h * .12) + "px"; flag.style.background = AR.navy; flag.style.top = arP(ly - 8 * U - s.h * .12) + "px";
  var cap = null;
  if (b.text) { cap = el("div", "ar-cap"); cap.textContent = b.text; cap.style.color = AR.ink; fit(cap, s.w * .86, 34 * U, 20 * U); cap.style.left = arP(s.x + s.w * .07) + "px"; cap.style.top = arP(s.y + s.h * .08) + "px"; }
  var all = [card, rul, bar, now, flag].concat(tags).concat(cap ? [cap] : []);
  all.forEach(hide);
  var stops = marks.map(function (m, i) { return { x: pos(i, m.text), at: m.at, text: m.text }; });
  return function (t) {
    var l = life(t, b.start, b.end, .45, .3);
    if (!l) { all.forEach(hide); return ""; }
    var pc = E.out5(clamp(l.t / .45)), dy = 60 * U * (1 - pc) + 10 * U * (1 - l.q);
    all.forEach(function (e) { if (e !== now && e !== flag) show(e, r3(l.q)); e.style.transform = "translateY(" + arP(dy) + "px)"; });
    // The bar runs on to each stop as it's said; the year counts along with it.
    var x = x0, label = "", k = "c" + r3(pc) + "q" + r3(l.q);
    for (var i = 0; i < stops.length; i++) {
      var st = stops[i], from = i ? stops[i - 1].x : x0, p = E.inOut(clamp((t - st.at) / .8));
      if (t < st.at) break;
      x = from + (st.x - from) * p;
      if (range && /^\d{4}$/.test(st.text)) { var y0 = i && /^\d{4}$/.test(stops[i - 1].text) ? +stops[i - 1].text : lo; label = String(Math.round(y0 + (+st.text - y0) * p)); }
      else label = st.text;
      k += "s" + i + "," + r3(p);
    }
    bar.style.transform = "translateY(" + arP(dy) + "px) scaleX(" + r3(Math.max(.001, (x - x0) / (x1 - x0))) + ")";
    if (label) {
      now.textContent = label;
      var nr = now.getBoundingClientRect();
      now.style.left = arP(Math.max(s.x + 10 * U, Math.min(s.x + s.w - nr.width - 10 * U, x - nr.width / 2))) + "px"; now.style.top = arP(ly - 8 * U - s.h * .12 - nr.height) + "px";
      show(now, r3(l.q)); show(flag, r3(l.q)); flag.style.left = arP(x - 2 * U) + "px"; flag.style.transform = now.style.transform = "translateY(" + arP(dy) + "px)";
      k += label;
    } else { hide(now); hide(flag); }
    return k;
  };
}

/* ---------- pie: a paper card, a hatched disc, the share in blue ---------- */
function arPie(b) {
  var g = arGeo(), c = g.card, S = c.s, P = parseNum(b.value || "") || { n: 50 }, v = /\//.test(b.value || "") ? (function () { var m = /(\d+)\s*\/\s*(\d+)/.exec(b.value); return m ? 100 * m[1] / m[2] : 50; })() : /^1 in (\d+)/.test(b.value || "") ? 100 / +/^1 in (\d+)/.exec(b.value)[1] : /half/i.test(b.value || "") ? 50 : P.n;
  v = clamp(v / 100, .02, 1);
  var hid = arId("h"), cx = S / 2, cy = S * .44, R = S * .3;
  var face = '<defs><pattern id="' + hid + '" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V10" stroke="' + AR.navy + '" stroke-width="2.2" opacity=".45"/></pattern></defs>' +
    '<path d="' + arTorn(0, 0, S, S, 171, 3 * U) + '" fill="#F4F0E6"/><circle cx="' + arP(cx) + '" cy="' + arP(cy) + '" r="' + arP(R) + '" fill="url(#' + hid + ')" stroke="' + AR.navy + '" stroke-width="' + arP(3 * U) + '"/>';
  var card = arBox(c.x, c.y, S, S, S, S, arCut(face, '<path d="' + arTorn(-5 * U, -5 * U, S + 10 * U, S + 10 * U, 177, 4 * U) + '" fill="' + AR.rim + '"/>', [6, 8, .3]));
  card.style.transformOrigin = "50% 50%";
  var wedge = svgEl("path", { fill: AR.blue, stroke: AR.navy, "stroke-width": arP(3 * U), "stroke-linejoin": "round" });
  card.querySelector("svg").appendChild(wedge);
  var lab = el("div", "ar-num ar-abs", card); lab.textContent = (b.value || "") + (b.text ? " " + b.text : "");
  lab.style.color = AR.navy; lab.style.fontSize = arP(S * .075) + "px"; lab.style.textTransform = "uppercase";
  fit(lab, S * .84, S * .075, S * .04);
  var lr = lab.getBoundingClientRect(); lab.style.left = arP(S / 2 - lr.width / 2) + "px"; lab.style.top = arP(S * .84 - lr.height / 2) + "px";
  hide(card);
  return function (t) {
    var l = life(t, b.start, b.end, .5, .3);
    if (!l) { hide(card); return ""; }
    var pc = E.backS(clamp(l.t / .45)), pw = E.inOut(clamp((l.t - .4) / .8)), a = pw * v * Math.PI * 2;
    show(card, r3(E.out(clamp(l.t / .2)) * l.q));
    card.style.transform = "translateY(" + arP(40 * U * (1 - pc) + 14 * U * (1 - l.q)) + "px) rotate(" + arP(3 + 5 * (1 - pc)) + "deg) scale(" + r3(.85 + .15 * pc) + ")";
    if (a <= 0) wedge.setAttribute("d", "");
    else if (a >= Math.PI * 2 - 1e-3) wedge.setAttribute("d", "M" + arP(cx) + " " + arP(cy - R) + "A" + arP(R) + " " + arP(R) + " 0 1 1 " + arP(cx - .01) + " " + arP(cy - R) + "Z");
    else wedge.setAttribute("d", "M" + arP(cx) + " " + arP(cy) + "L" + arP(cx) + " " + arP(cy - R) + "A" + arP(R) + " " + arP(R) + " 0 " + (a > Math.PI ? 1 : 0) + " 1 " + arP(cx + Math.sin(a) * R) + " " + arP(cy - Math.cos(a) * R) + "Z");
    return "c" + r3(pc) + "w" + r3(pw) + "q" + r3(l.q);
  };
}

/* ---------- height chart: paper columns rising to the figures ---------- */
function arHeight(b) {
  var g = arGeo(), c = g.chart, items = (b.items || []).slice(0, 4), vals = items.map(function (m) { var p = parseNum(m.text); return p ? p.n : NaN; });
  var known = vals.filter(function (x) { return isFinite(x) && x > 0; });
  if (known.length < items.length || !items.length) {
    // No figures to scale by: columns rising to the last, which stands tallest.
    var gen = items.length ? items : [{ text: "", at: b.start + .35 }, { text: "", at: b.start + .6 }, { text: "", at: b.start + .85 }];
    items = gen; vals = gen.map(function (_, i) { return .34 + .66 * Math.pow((i + 1) / gen.length, 1.4); });
    known = vals;
  }
  var top = Math.max.apply(null, known), n = items.length, base = c.y + c.h, gap = c.w * .06, cw = Math.min(c.w * .2, (c.w * .86 - gap * (n - 1)) / n), x0 = c.x + c.w * .1 + (c.w * .86 - (cw * n + gap * (n - 1))) / 2;
  var axis = el("div", "ar-full"), ax = '<svg width="' + D.W + '" height="' + D.H + '"><path d="M' + arP(c.x + c.w * .05) + ' ' + arP(c.y) + 'V' + arP(base) + 'H' + arP(c.x + c.w) + '" stroke="' + AR.navy + '" stroke-width="' + arP(3 * U) + '" fill="none"/>';
  for (var tk = 1; tk <= 4; tk++) ax += '<path d="M' + arP(c.x + c.w * .05) + ' ' + arP(base - c.h * .92 * tk / 4) + 'h' + arP(14 * U) + '" stroke="' + AR.navy + '" stroke-width="' + arP(2 * U) + '"/>';
  axis.innerHTML = ax + '</svg>';
  var best = vals.indexOf(top), cols = [];
  items.forEach(function (m, i) {
    var h = Math.max(c.h * .9 * vals[i] / top, 26 * U), x = x0 + i * (cw + gap), blue = i === best;
    var fill = blue ? AR.blue : ["#B98D5F", "#C9A77C", "#A66F4C", "#D2B48A"][i % 4];
    var svg = '<path d="M0 ' + arP(h) + 'V' + arP(cw * .2) + 'H' + arP(cw * .18) + 'V0H' + arP(cw * .82) + 'V' + arP(cw * .2) + 'H' + arP(cw) + 'V' + arP(h) + 'Z" fill="' + fill + '" stroke="' + AR.rim + '" stroke-width="' + arP(5 * U) + '" stroke-linejoin="round"/>';
    for (var y = cw * .34; y < h - 12 * U; y += 22 * U) svg += '<path d="M' + arP(cw * .16) + ' ' + arP(y) + 'H' + arP(cw * .84) + '" stroke="' + (blue ? "#BFD0EC" : "#6E5440") + '" stroke-width="' + arP(5 * U) + '" stroke-dasharray="' + arP(9 * U) + ' ' + arP(7 * U) + '" opacity=".5"/>';
    var fid = arId("f"), col = arBox(x, base - h, cw, h, arP(cw), arP(h), '<defs>' + arShadow(fid, 4, 5, .28) + '</defs><g filter="url(#' + fid + ')">' + svg + '</g>');
    col.style.transformOrigin = "50% 100%";
    var num = null;
    if (items[i].text) { num = el("div", "ar-num"); num.textContent = items[i].text; num.style.fontSize = arP(Math.min(30 * U, cw * .22)) + "px"; num.style.color = blue ? AR.blue : AR.navy; var nr = num.getBoundingClientRect(); num.style.left = arP(x + cw / 2 - nr.width / 2) + "px"; num.style.top = arP(base - h - nr.height - 14 * U) + "px"; hide(num); }
    hide(col);
    cols.push({ e: col, num: num, at: items[i].at, h: h, x: x });
  });
  var guide = el("div", "ar-full"), bc = cols[best];
  guide.innerHTML = '<svg width="' + D.W + '" height="' + D.H + '"><path d="M' + arP(c.x + c.w * .05) + ' ' + arP(base - bc.h) + 'H' + arP(bc.x) + '" stroke="' + AR.navy + '" stroke-width="' + arP(2 * U) + '" stroke-dasharray="' + arP(6 * U) + ' ' + arP(6 * U) + '"/></svg>';
  var cap = null;
  if (b.text) { cap = el("div", "ar-cap"); cap.textContent = b.text; cap.style.fontSize = arP(34 * U) + "px"; cap.style.color = AR.ink; var cr = cap.getBoundingClientRect(); cap.style.left = arP(c.x + c.w / 2 - cr.width / 2) + "px"; cap.style.top = arP(base + 18 * U) + "px"; }
  [axis, guide].concat(cap ? [cap] : []).forEach(hide);
  return function (t) {
    var l = life(t, b.start, b.end, .35, .3);
    if (!l) { [axis, guide].concat(cap ? [cap] : []).forEach(hide); cols.forEach(function (o) { hide(o.e); if (o.num) hide(o.num); }); return ""; }
    var pa = E.out(clamp(l.t / .35)), k = "q" + r3(l.q) + "a" + r3(pa);
    show(axis, r3(pa * l.q)); if (cap) show(cap, r3(pa * l.q));
    var done = true;
    cols.forEach(function (o, i) {
      var p = E.out5(clamp((t - o.at) / .7));
      if (p < 1) done = false;
      show(o.e, p > 0 ? r3(l.q) : 0);
      o.e.style.transform = "scaleY(" + r3(Math.max(.001, p)) + ")";
      if (o.num) { var pn = clamp((t - o.at - .55) / .25); show(o.num, r3(pn * l.q)); o.num.style.transform = "translateY(" + arP(10 * U * (1 - pn)) + "px)"; k += "n" + r3(pn); }
      k += "c" + i + "," + r3(p);
    });
    var pg = clamp((t - (bc.at + .7)) / .3);
    show(guide, r3(pg * l.q));
    return k + "g" + r3(pg);
  };
}
`;

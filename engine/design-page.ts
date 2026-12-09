/**
 * The page Depth word is drawn on (engine/design.ts has the data). Data arrives through window.__init;
 * window.__frame(t) draws moment t and returns a short key of what it drew (same key = same picture, so the capture
 * reuses the last frame). No clocks or CSS transitions: every frame is computed from t, so renders are identical.
 */

const CSS = String.raw`
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
#root{position:absolute;left:0;top:0;overflow:hidden}
#root>*{position:absolute;box-sizing:border-box}
#root *{box-sizing:border-box}
.d-shade{left:0;top:0;width:100%;height:100%}
.d-big{left:0;width:100%;text-align:center;font-family:'Anton';line-height:.9;white-space:nowrap}
.d-big span{display:inline-block;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 16px 34px rgba(0,0,0,.38))}
.d-big.v0 span{background-image:linear-gradient(180deg,#FFFCD0 0%,#FFE95A 42%,#F7C600 100%)}
.d-big.v1 span{background-image:linear-gradient(180deg,#FFFFFF 0%,#EEF2FA 50%,#BFCBE0 100%)}
.d-big.v2 span{background-image:linear-gradient(180deg,#E9FDFF 0%,#86E9FF 45%,#2EA6FF 100%)}
.d-big.v3 span{background-image:linear-gradient(180deg,#FFE3EC 0%,#FF8FB3 45%,#FF3D7F 100%)}
`;

const JS = String.raw`
var D, root, U = 1, G = { shadeO: 0 }, items = [];
function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; (parent || root).appendChild(e); return e; }
function clamp(x, a, b) { if (a === undefined) a = 0; if (b === undefined) b = 1; return Math.min(b, Math.max(a, x)); }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
/* p: 0..1 over the entrance, q: 1..0 over the exit after end; null when off screen */
function life(t, s, e, inDur, outDur) { if (t < s - 1e-4 || t > e + outDur) return null; return { p: clamp((t - s) / inDur), q: 1 - clamp((t - e) / outDur) }; }
function r3(x) { return Math.round(x * 1000) / 1000; }
function show(e, o) { e.style.visibility = o > 0.002 ? "visible" : "hidden"; e.style.opacity = o; }
function hide(e) { e.style.visibility = "hidden"; e.style.opacity = 0; }
function variant(scene) { var s = D.scenes[scene] || D.scenes[0]; return s ? s.variant : 0; }
function fit(e, maxW, maxPx, minPx, m) {
  m = m || e;
  var w = function () { return m.getBoundingClientRect().width; };
  e.style.fontSize = maxPx + "px"; if (w() <= maxW) return maxPx;
  var lo = minPx, hi = maxPx;
  for (var k = 0; k < 16; k++) { var mid = (lo + hi) / 2; e.style.fontSize = mid + "px"; if (w() > maxW) hi = mid; else lo = mid; }
  e.style.fontSize = lo + "px"; return lo;
}
function headTop() {
  var y = D.head.y * D.H, w = D.head.w * D.W;
  return D.head.top !== undefined && D.head.top !== null ? D.head.top * D.H : y - w * .62;
}

/* A giant word behind the head: it settles in from slightly too big, then lifts away. */
function giant(b) {
  var box = el("div", "d-big v" + variant(b.scene)), span = el("span", "", box); span.textContent = b.text;
  var size = fit(box, D.W * .94, D.W * .44, D.W * .12, span);
  box.style.top = r3(Math.max(D.H * .03, G.top + size * .08 - size * .45)) + "px";
  return function (t) {
    var l = life(t, b.start, b.end, .45, .3); if (!l) { hide(box); return ""; }
    var p = easeOut(l.p), o = p * l.q, s = 1.24 - .24 * p;
    show(box, r3(o));
    box.style.transform = "translateY(" + r3((1 - l.q) * -26 * U) + "px) scale(" + r3(s) + ")";
    box.style.letterSpacing = r3(.07 * (1 - p) - .01) + "em";
    G.shadeO = Math.max(G.shadeO, o);
    return r3(o) + ":" + r3(s);
  };
}

window.__init = function (data) {
  D = data; root = document.getElementById("root");
  root.style.width = D.W + "px"; root.style.height = D.H + "px";
  document.body.style.width = D.W + "px"; document.body.style.height = D.H + "px";
  U = Math.min(D.W, D.H) / 1080;
  G.top = headTop();
  // A soft shadow around the head while a word is up, so the word reads against any background.
  var shade = el("div", "d-shade");
  shade.style.background = "radial-gradient(ellipse 88% 36% at " + (D.head.x * 100) + "% " + (D.head.y * 100) + "%, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 72%)";
  hide(shade);
  D.beats.forEach(function (b) { items.push(giant(b)); });
  items.push(function () { var o = r3(G.shadeO * .9); if (o <= 0) { hide(shade); return ""; } show(shade, o); return "sh" + o; });
};
/* The shade covers the whole frame, so the capture always takes every row. */
window.__bounds = function () { return null; };
window.__frame = function (t) {
  G.shadeO = 0;
  var k = [];
  for (var i = 0; i < items.length; i++) { var s = items[i](t); if (s) k.push(i + ":" + s); }
  return k.join("|") || "empty";
};
`;

/**
 * The page's HTML. `fontUrl` turns a bundled font's file name into a link the page can load: a file:// link on the
 * worker (engine/html-layer.ts), /fonts/... in the editor's preview. Pure: no Node imports.
 */
export function designPage(fontUrl: (file: string) => string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Anton';src:url('${fontUrl("Anton-Regular.ttf")}');font-weight:400;font-display:block}
${CSS}
</style></head><body><div id="root"></div><script>${JS}</script></body></html>`;
}

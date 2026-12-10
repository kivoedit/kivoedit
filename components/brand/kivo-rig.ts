/**
 * One driver for every mascot on the page (components/brand/Kivo.tsx): a blink scheduler, eyes that follow a mouse
 * pointer, a hop when tapped, and a nap after 30 s without input. It only toggles classes and attributes and moves the
 * pupils, so the browser animates transforms and opacity and nothing else. Mascots off screen are skipped, the lite
 * tier and reduced motion keep the eyes still, and everything stops once the last mascot leaves the page.
 */

const NAP_AFTER_MS = 30_000;
const WAKE_EVENTS = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"] as const;

const pupils = new Map<HTMLElement, SVGGElement[]>();
const visible = new Set<HTMLElement>();
const hopTimers = new WeakMap<HTMLElement, number>();
let io: IntersectionObserver | null = null;
let blinkTimer = 0;
let napTimer = 0;
let napping = false;
let px = 0;
let py = 0;
let movedAt = 0;
let looking = false;

const lite = () => document.documentElement.dataset.tier === "lite";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const busy = (el: HTMLElement) => el.hasAttribute("data-asleep") || ["sleep", "cheer", "oops"].includes(el.dataset.mood ?? "");

/** A quick hop with a squash on landing, and sparkles. (The tap itself wakes napping mascots, through wake.) */
export function hop(el: HTMLElement): void {
  el.classList.remove("hop", "burst");
  void el.getBoundingClientRect(); // restart the animation
  el.classList.add("hop", "burst");
  window.clearTimeout(hopTimers.get(el));
  hopTimers.set(
    el,
    window.setTimeout(() => el.classList.remove("hop", "burst"), 760),
  );
}

function blinkLater(): void {
  blinkTimer = window.setTimeout(
    () => {
      if (!still() && !document.hidden) {
        for (const el of visible) {
          if (busy(el) || Math.random() >= 0.28) continue;
          el.classList.add("blink");
          window.setTimeout(() => el.classList.remove("blink"), 130);
        }
      }
      blinkLater();
    },
    900 + Math.random() * 700,
  );
}

function look(): void {
  looking = false;
  if (lite() || still()) return;
  for (const el of visible) {
    const r = el.getBoundingClientRect();
    const dx = px - (r.left + r.width / 2);
    const dy = py - (r.top + r.height * 0.52);
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 260) * 4.2;
    const t = `translate(${((dx / d) * k).toFixed(2)}px, ${((dy / d) * k * 0.8).toFixed(2)}px)`;
    for (const p of pupils.get(el) ?? []) p.style.transform = t;
  }
  // Runs only while the pointer moves.
  if (performance.now() - movedAt < 600) {
    looking = true;
    requestAnimationFrame(look);
  }
}

function onPointer(e: PointerEvent): void {
  if (e.pointerType !== "mouse") return;
  px = e.clientX;
  py = e.clientY;
  movedAt = performance.now();
  if (!looking) {
    looking = true;
    requestAnimationFrame(look);
  }
}

function wake(): void {
  if (napping) {
    napping = false;
    for (const el of pupils.keys()) {
      if (!el.hasAttribute("data-asleep")) continue;
      el.removeAttribute("data-asleep");
      if (visible.has(el)) hop(el);
    }
  }
  window.clearTimeout(napTimer);
  napTimer = window.setTimeout(() => {
    napping = true;
    for (const el of pupils.keys()) if (el.dataset.mood === "idle" && el.dataset.nap !== "off") el.setAttribute("data-asleep", "");
  }, NAP_AFTER_MS);
}

function start(): void {
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      el.classList.toggle("off", !e.isIntersecting);
      if (e.isIntersecting) visible.add(el);
      else visible.delete(el);
    }
  });
  blinkLater();
  window.addEventListener("pointermove", onPointer, { passive: true });
  for (const ev of WAKE_EVENTS) window.addEventListener(ev, wake, { passive: true });
  wake();
}

function stop(): void {
  io?.disconnect();
  io = null;
  window.clearTimeout(blinkTimer);
  window.clearTimeout(napTimer);
  window.removeEventListener("pointermove", onPointer);
  for (const ev of WAKE_EVENTS) window.removeEventListener(ev, wake);
  napping = false;
}

/** Brings one mascot's element to life; the returned function lets it go. */
export function attachKivo(el: HTMLElement): () => void {
  if (!pupils.size) start();
  pupils.set(el, [...el.querySelectorAll<SVGGElement>(".pupil")]);
  io?.observe(el);
  return () => {
    io?.unobserve(el);
    visible.delete(el);
    pupils.delete(el);
    el.removeAttribute("data-asleep");
    if (!pupils.size) stop();
  };
}

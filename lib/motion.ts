"use client";
import { useEffect, useState } from "react";

/**
 * Site-wide "pause motion" switch for the marketing videos and animations (WCAG 2.2.2 Pause, Stop, Hide).
 * Stored on <html data-motion> so CSS can pause animations too. Defaults to paused for reduced-motion and
 * Save-Data visitors. setMotionPaused is there for a pause / play control; no page shows one at the moment.
 */
const KEY = "volt-motion";

export function initMotion() {
  const root = document.documentElement;
  if (root.dataset.motion) return;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  root.dataset.motion = saved === "on" || saved === "paused" ? saved : reduce || saveData ? "paused" : "on";
}

export const motionPaused = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "paused";

export function setMotionPaused(paused: boolean) {
  document.documentElement.dataset.motion = paused ? "paused" : "on";
  try {
    localStorage.setItem(KEY, paused ? "paused" : "on");
  } catch {}
  window.dispatchEvent(new Event(KEY));
}

export function onMotionChange(fn: () => void) {
  window.addEventListener(KEY, fn);
  return () => window.removeEventListener(KEY, fn);
}

export function useMotionPaused() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    initMotion();
    setPaused(motionPaused());
    return onMotionChange(() => setPaused(motionPaused()));
  }, []);
  return paused;
}

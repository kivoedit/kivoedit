"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A reviewer's own photo (their Google picture, or one they allowed). Photo links can break later (a changed or
 * removed picture), so a failed load falls back to the initials passed as children instead of a broken image.
 */
export function ReviewAvatar({ src, className, children }: { src: string; className?: string; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An error that happened before hydration never reaches onError; catch it here.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return children;
  // External hosts, so a plain img rather than next/image.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={img} src={src} alt="" width={44} height={44} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={className} />;
}

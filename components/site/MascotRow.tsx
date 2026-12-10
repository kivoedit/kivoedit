"use client";

import { useEffect, useState } from "react";
import { Kivo } from "../brand/Kivo";
import { KIVO_CREW, type KivoCharacter, type KivoMood } from "../brand/kivo-art";

/** The crew under the hero, in order, with the mood each shows under the pointer or a finger. */
const ROW: Array<{ c: KivoCharacter; size: string; act: KivoMood }> = [
  { c: "snip", size: "clamp(54px, 13vw, 92px)", act: "snip" },
  { c: "cap", size: "clamp(54px, 13vw, 92px)", act: "think" },
  { c: "kivo", size: "clamp(78px, 19vw, 132px)", act: "cheer" },
  { c: "beat", size: "clamp(54px, 13vw, 92px)", act: "listen" },
  { c: "hue", size: "clamp(54px, 13vw, 92px)", act: "paint" },
];

/**
 * Kivo and the crew hop in one after another; Kivo waves hello. Each shows what it does while hovered (or tapped,
 * which also makes it hop), and they nod off after 30 s without input like every mascot (components/brand).
 */
export function MascotRow() {
  const [active, setActive] = useState<KivoCharacter | null>(null);
  const [hello, setHello] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => setHello(false), 2600);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <ul className="mx-auto mt-12 flex max-w-[640px] items-end justify-center gap-[clamp(6px,2.4vw,22px)]" aria-label="Kivo and the crew">
      {ROW.map(({ c, size, act }, i) => {
        const who = KIVO_CREW[c];
        const mood: KivoMood = active === c ? act : c === "kivo" && hello ? "wave" : "idle";
        return (
          <li
            key={c}
            className="kivo-enter flex flex-col items-center"
            style={{ ["--d" as string]: `${250 + i * 110}ms` }}
            onPointerEnter={(e) => e.pointerType === "mouse" && setActive(c)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            onClick={() => setActive((a) => (a === c ? null : c))}
          >
            <Kivo character={c} mood={mood} size={size} label={`${who.name}, ${who.role}`} />
            <span className="mt-1.5 text-[13px] font-semibold leading-tight text-ink sm:text-[14.5px]">{who.name}</span>
            <span className="text-[12px] leading-tight text-fog sm:text-[13px]">{who.role}</span>
          </li>
        );
      })}
    </ul>
  );
}

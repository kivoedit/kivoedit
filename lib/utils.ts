import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names and settles Tailwind conflicts (the last class wins), the helper every shadcn-style component
 * imports. KivoEdit's own components use the simpler `cx` in components/ui.tsx.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

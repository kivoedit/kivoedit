import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (d: React.ReactNode, props: P, vb = "0 0 24 24") => (
  <svg viewBox={vb} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
    {d}
  </svg>
);

export const IconHome = (p: P) => base(<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1v-7.5Z" />, p);
export const IconFolder = (p: P) => base(<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" />, p);
export const IconPlug = (p: P) => base(<><path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0V7ZM12 16v5" /></>, p);
export const IconCard = (p: P) => base(<><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>, p);
export const IconPlus = (p: P) => base(<path d="M12 5v14M5 12h14" />, p);
export const IconUpload = (p: P) => base(<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" />, p);
export const IconLink = (p: P) => base(<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />, p);
export const IconSliders = (p: P) => base(<path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6" />, p);
export const IconArrowUp = (p: P) => base(<path d="M12 19V5M6 11l6-6 6 6" />, p);
export const IconArrowRight = (p: P) => base(<path d="M5 12h14M13 6l6 6-6 6" />, p);
export const IconPalette = (p: P) => base(<><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1a1.7 1.7 0 0 1 1.3-2.8h2a4.1 4.1 0 0 0 4.1-4.1c0-4.1-3.8-7.3-8.7-7.3Z" /><circle cx="7.6" cy="11.6" r="1.1" /><circle cx="10.2" cy="7.5" r="1.1" /><circle cx="14.8" cy="7.7" r="1.1" /></>, p);
export const IconUndo = (p: P) => base(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />, p);
export const IconRedo = (p: P) => base(<path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />, p);
export const IconDownload = (p: P) => base(<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" />, p);
export const IconSpark = (p: P) => base(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />, p);
export const IconX = (p: P) => base(<path d="M6 6l12 12M18 6 6 18" />, p);
export const IconCheck = (p: P) => base(<path d="m5 12.5 4.5 4.5L19 7.5" />, p);
export const IconCopy = (p: P) => base(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>, p);
export const IconMenu = (p: P) => base(<path d="M4 7h16M4 12h16M4 17h16" />, p);
export const IconLogout = (p: P) => base(<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />, p);
export const IconFilm = (p: P) => base(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" /></>, p);
export const IconWave = (p: P) => base(<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0" />, p);
export const IconChat = (p: P) => base(<path d="M5 18.5V6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H8.5L5 18.5Z" />, p);
export const IconTrash = (p: P) => base(<path d="M5 7h14M9 7V5h6v2M7 7l.8 12h8.4L17 7" />, p);
export const IconKey = (p: P) => base(<><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M14 9l2 2" /></>, p);
export const IconTerminal = (p: P) => base(<><rect x="3" y="4.5" width="18" height="15" rx="2" /><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17" /></>, p);
export const IconPause = (p: P) => base(<><rect x="6.5" y="5" width="3.5" height="14" rx="1" /><rect x="14" y="5" width="3.5" height="14" rx="1" /></>, p);
export const IconPlay = (p: P) => base(<path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5Z" />, p);
export const IconPin = (p: P) => base(<><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>, p);
export const IconMail = (p: P) => base(<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></>, p);
export const IconCaptions = (p: P) => base(<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10.5 10.2a2 2 0 1 0 0 3.6M17 10.2a2 2 0 1 0 0 3.6" /></>, p);
export const IconScissors = (p: P) => base(<><circle cx="6" cy="7" r="2.5" /><circle cx="6" cy="17" r="2.5" /><path d="M8.2 8.3 20 16M8.2 15.7 20 8" /></>, p);
export const IconLayers = (p: P) => base(<path d="m12 4 8.5 4.5L12 13 3.5 8.5 12 4ZM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5" />, p);
export const IconCrop = (p: P) => base(<path d="M7 3v13a1 1 0 0 0 1 1h13M3 7h13a1 1 0 0 1 1 1v13" />, p);
/** A video with sparkles: "Edit like this video" (copy a reference's style). */
export const IconReference = (p: P) => base(<><rect x="3" y="5" width="12" height="14" rx="2.2" /><path d="M7.6 9.6v4.8l3.9-2.4-3.9-2.4Z" /><path d="M19 3.5v4M17 5.5h4M19.5 12.5v3M18 14h3" /></>, p);
export const IconWand = (p: P) => base(<path d="m4 20 11-11M14 5l1-2 1 2 2 1-2 1-1 2-1-2-2-1 2-1ZM19 12l.6-1.2L21 10l-1.4-.8L19 8l-.6 1.2L17 10l1.4.8L19 12Z" />, p);
export const IconChevronLeft = (p: P) => base(<path d="m14.5 6-6 6 6 6" />, p);
export const IconChevronDown = (p: P) => base(<path d="m6 9.5 6 6 6-6" />, p);
export const IconSearch = (p: P) => base(<><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>, p);
export const IconMinus = (p: P) => base(<path d="M5.5 12h13" />, p);
export const IconVolume = (p: P) => base(<><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4v-5Z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" /></>, p);
export const IconMute = (p: P) => base(<><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4v-5Z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>, p);
export const IconExpand = (p: P) => base(<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />, p);
export const IconMusic = (p: P) => base(<><path d="M9 17.5V6l10-2v11.5" /><circle cx="6.5" cy="17.5" r="2.5" /><circle cx="16.5" cy="15.5" r="2.5" /></>, p);
export const IconType = (p: P) => base(<path d="M5 7V5h14v2M12 5v14M9 19h6" />, p);
export const IconClock = (p: P) => base(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>, p);
export const IconUsers = (p: P) => base(<><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17 13.8a5.5 5.5 0 0 1 3.5 5.2" /></>, p);
export const IconArrowUpRight = (p: P) => base(<path d="M7 17 17 7M8.5 7H17v8.5" />, p);

/** Plans are shared by the pricing page, the API (limits) and the worker. Count videos, not credits. */
export type PlanId = "free" | "creator" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  usd: { monthly: number; yearlyPerMonth: number };
  inr: { monthly: number; yearlyPerMonth: number };
  /** Videos included. Free = lifetime total, paid = per calendar month. */
  videos: number;
  period: "lifetime" | "month";
  maxFootageMinutes: number;
  maxClips: number;
  resolution: "720p" | "1080p";
  watermark: boolean;
  maxVariations: number;
  /** Prompt edits / fix buttons included per video before they count as a new video. */
  revisionsPerVideo: number;
  priority: number;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "Try Volt on your own footage",
    usd: { monthly: 0, yearlyPerMonth: 0 },
    inr: { monthly: 0, yearlyPerMonth: 0 },
    videos: 2,
    period: "lifetime",
    maxFootageMinutes: 3,
    maxClips: 10,
    resolution: "720p",
    watermark: true,
    maxVariations: 1,
    revisionsPerVideo: 3,
    priority: 0,
    features: ["2 videos to try", "Up to 3 min of footage per video", "720p export with watermark", "3 prompt edits per video", "All vibes and caption styles"],
  },
  creator: {
    id: "creator",
    name: "Creator",
    tagline: "For creators posting every week",
    usd: { monthly: 19, yearlyPerMonth: 15.83 },
    inr: { monthly: 499, yearlyPerMonth: 416 },
    videos: 30,
    period: "month",
    maxFootageMinutes: 15,
    maxClips: 30,
    resolution: "1080p",
    watermark: false,
    maxVariations: 3,
    revisionsPerVideo: 5,
    priority: 1,
    features: ["30 videos every month", "Up to 15 min of footage per video", "1080p, no watermark", "3 variations at once", "5 prompt edits per video", "Captions in any language"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For daily posters and small teams",
    usd: { monthly: 39, yearlyPerMonth: 32.5 },
    inr: { monthly: 999, yearlyPerMonth: 833 },
    videos: 100,
    period: "month",
    maxFootageMinutes: 30,
    maxClips: 30,
    resolution: "1080p",
    watermark: false,
    maxVariations: 5,
    revisionsPerVideo: 10,
    priority: 2,
    features: ["100 videos every month", "Up to 30 min of footage per video", "1080p, no watermark", "5 variations at once", "10 prompt edits per video", "Priority rendering"],
  },
};

export const planOf = (id: string | null | undefined): Plan => PLANS[(id as PlanId) in PLANS ? (id as PlanId) : "free"];

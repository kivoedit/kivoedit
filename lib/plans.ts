import type { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";

/** Plans are shared by the pricing page, the API (limits) and the worker. Count videos, not credits. */
export type PlanId = "free" | "agent" | "creator" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  usd: { monthly: number; yearlyPerMonth: number };
  inr: { monthly: number; yearlyPerMonth: number };
  /** Videos included. Free = lifetime total, paid = per billing period. */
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
  /**
   * Start and change edits inside KivoEdit (composer, chat, quick fixes). Agent-plan edits run through the user's own AI
   * (Claude, Codex, Cursor, ChatGPT) over MCP / the agent skill — cheaper for us, so cheaper for them.
   */
  appEditor: boolean;
  features: string[];
}

/**
 * How many caption styles and caption languages the engine has, for plan copy. Typed as the length of the engine's own
 * lists, so the build fails the moment a style or language is added or removed without updating these. (Importing the
 * lists themselves would put engine/types.ts and zod into the pricing page's browser bundle.)
 */
export const CAPTION_STYLE_COUNT: (typeof CAPTION_STYLE_IDS)["length"] = 12;
export const CAPTION_LANGUAGE_COUNT: (typeof CAPTION_LANGUAGES)["length"] = 8;

/** Display order. */
export const PLAN_ORDER: PlanId[] = ["free", "agent", "creator", "pro"];
export const PLAN_RANK: Record<PlanId, number> = { free: 0, agent: 1, creator: 2, pro: 3 };

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "Try KivoEdit on your own footage",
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
    appEditor: true,
    features: ["2 videos to try", "In-app editor and AI agents", "Up to 3 min of footage per video", "720p export with watermark", `All ${CAPTION_STYLE_COUNT} caption styles`],
  },
  agent: {
    id: "agent",
    name: "Agent",
    tagline: "Edit from Claude, Codex, Cursor or ChatGPT",
    usd: { monthly: 8, yearlyPerMonth: 8 },
    inr: { monthly: 249, yearlyPerMonth: 208 },
    videos: 30,
    period: "month",
    maxFootageMinutes: 10,
    maxClips: 30,
    resolution: "1080p",
    watermark: false,
    maxVariations: 3,
    revisionsPerVideo: 5,
    priority: 1,
    appEditor: false,
    features: ["30 videos every month", "Your AI drives KivoEdit via MCP + agent skill", "1080p, no watermark", "Up to 10 min of footage per video", "5 AI changes per video + unlimited exact edits", "View & download in KivoEdit (no in-app editor)"],
  },
  creator: {
    id: "creator",
    name: "Creator",
    tagline: "The full KivoEdit editor, plus your AI agents",
    usd: { monthly: 19, yearlyPerMonth: 9 },
    inr: { monthly: 499, yearlyPerMonth: 416 },
    videos: 30,
    period: "month",
    maxFootageMinutes: 15,
    maxClips: 30,
    resolution: "1080p",
    watermark: false,
    maxVariations: 3,
    revisionsPerVideo: 5,
    priority: 2,
    appEditor: true,
    features: ["30 videos every month", "Edit in KivoEdit: AI chat + timeline editor", "Everything in Agent", "Up to 15 min of footage per video", "3 variations at once", `Captions in ${CAPTION_LANGUAGE_COUNT} languages`],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For daily posters and small teams",
    usd: { monthly: 49, yearlyPerMonth: 29 },
    inr: { monthly: 999, yearlyPerMonth: 833 },
    videos: 100,
    period: "month",
    maxFootageMinutes: 30,
    maxClips: 30,
    resolution: "1080p",
    watermark: false,
    maxVariations: 5,
    revisionsPerVideo: 10,
    priority: 3,
    appEditor: true,
    features: ["100 videos every month", "Everything in Creator", "Up to 30 min of footage per video", "5 variations at once", "10 AI changes per video", "Priority rendering"],
  },
};

/**
 * The $1 trial: Creator for `days` with `videos` to make, then Creator's normal monthly price unless cancelled before
 * the trial ends. One per person. Must match the Whop plan behind WHOP_PLAN_TRIAL (initial price $1, a 3-day trial,
 * then the Creator price monthly) — always show the renewal price next to the offer. The quota holds a trial to
 * `videos` (lib/usage.ts); the plan's full allowance starts with the first paid month.
 */
export const TRIAL = { price: 1, days: 3, videos: 1, plan: "creator" as const };

const videosWord = (n: number) => `${n} video${n === 1 ? "" : "s"}`;

/** The biggest yearly saving across the paid plans, as a whole percent (for "save up to ..." labels). */
export const yearlySavingsPct = () =>
  Math.round(
    100 *
      Math.max(
        0,
        ...Object.values(PLANS)
          .filter((p) => p.usd.monthly > 0)
          .map((p) => (p.usd.monthly - p.usd.yearlyPerMonth) / p.usd.monthly),
      ),
  );
export const trialTerms = () =>
  `$${TRIAL.price} for ${TRIAL.days} days of ${PLANS[TRIAL.plan].name} with ${videosWord(TRIAL.videos)} to make, then $${PLANS[TRIAL.plan].usd.monthly}/month. Cancel any time in those ${TRIAL.days} days and you won't be charged again.`;

/** A subscription as the trial rule sees it (db/schema.ts subscriptions). */
export interface TrialFacts {
  status: string;
  productId: string;
  start: Date | null;
  end: Date | null;
}

/**
 * On the $1 trial: every subscription that keeps paid features on is the trial, still in its first, trial-length
 * period. Whop may report a paid-$1 trial as trialing or as active, so for the trial plan (`trialVariant`, the Whop
 * plan id behind WHOP_PLAN_TRIAL) the period's length decides; its first full month is no longer the trial.
 */
export function onTrialPeriod(subs: TrialFacts[], trialVariant: string | undefined): boolean {
  const trialLength = (TRIAL.days + 1) * 86_400_000;
  return (
    subs.length > 0 &&
    subs.every((s) => s.status === "trialing" || (trialVariant !== undefined && s.productId === trialVariant && s.start !== null && s.end !== null && s.end.getTime() - s.start.getTime() <= trialLength))
  );
}

/** The trial in three steps, the same on every card that offers it (the site, Billing, the paywall). */
export const trialSteps = (): Array<{ when: string; what: string; detail: string }> => {
  const p = PLANS[TRIAL.plan];
  return [
    { when: "Today", what: `$${TRIAL.price}`, detail: `${p.name} unlocked: the full editor and every style` },
    { when: `Days 1–${TRIAL.days}`, what: videosWord(TRIAL.videos), detail: `Make ${TRIAL.videos === 1 ? "a video" : videosWord(TRIAL.videos)} in any style and change it by chatting` },
    { when: `Day ${TRIAL.days + 1}`, what: `$${p.usd.monthly}/month`, detail: `${p.name} continues with ${p.videos} videos a month. Cancel before then and you pay nothing more` },
  ];
};

/** Clips a video can start from: the most on any paid plan, and on Free. */
export const maxClipsPaid = () => Math.max(...Object.values(PLANS).filter((p) => p.usd.monthly > 0).map((p) => p.maxClips));
export const maxClipsFree = () => PLANS.free.maxClips;

export const planOf = (id: string | null | undefined): Plan => PLANS[(id as PlanId) in PLANS ? (id as PlanId) : "free"];
export const orderedPlans = () => PLAN_ORDER.map((id) => PLANS[id]);

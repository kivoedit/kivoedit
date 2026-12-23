import type { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";

/**
 * Plans are shared by the pricing page, the API (limits) and the worker. Count videos, not credits.
 *
 * There is no Free plan: everyone starts with the $1 trial (TRIAL below) or a paid plan. "free" is only the state of an
 * account with no plan — a new account, or one whose plan has ended (db/schema.ts user.plan defaults to it). It makes
 * no videos and no changes (lib/actions.ts sends it to the paywall), and it's never offered as a plan.
 */
export type PlanId = "free" | "agent" | "creator" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  usd: { monthly: number; yearlyPerMonth: number };
  inr: { monthly: number; yearlyPerMonth: number };
  /** Videos included per billing period (none with no plan). */
  videos: number;
  period: "lifetime" | "month";
  maxFootageMinutes: number;
  maxClips: number;
  resolution: "720p" | "1080p";
  watermark: boolean;
  maxVariations: number;
  /** Prompt edits / fix buttons included per video before they count as a new video. */
  revisionsPerVideo: number;
  /**
   * How many of the plan's videos KivoEdit's AI director makes, in the same window as `videos`. On a first edit of
   * someone talking, the director (Claude Opus) makes the edit from the planners' draft in the style, with its skills,
   * and checks the render (engine/pipeline.ts directFirstEdit): about $0.45 of Claude, against $0.05 without it. Past
   * the allowance the planners make the edit alone. Counted in lib/usage.ts, applied by the worker (worker/process.ts).
   */
  directedEdits: number;
  /**
   * How many AI chat changes the plan includes, in the same window as `videos`: requests in words (the app's chat, or
   * the user's AI through kivoedit_edit_video) that KivoEdit's AI turns into a new version, about $0.07 of Claude each
   * (docs/COSTS.md). Answers that change nothing, quick fixes, settings and timeline edits don't use one. Past it,
   * requests in words wait for the window to start again (lib/actions.ts startRevision, worker/process.ts) and
   * everything else keeps working. Counted in lib/usage.ts.
   */
  chatChanges: number;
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

/** Display order: the plans anyone can buy (no plan isn't one). */
export const PLAN_ORDER: PlanId[] = ["agent", "creator", "pro"];
export const PLAN_RANK: Record<PlanId, number> = { free: 0, agent: 1, creator: 2, pro: 3 };

/** A plan card's AI-director line (tested against each plan's directedEdits). */
export const directorLine = (directed: number, period: Plan["period"]) => `AI director on ${directed} video${directed === 1 ? "" : "s"}${period === "month" ? " a month" : ""}`;
/** A plan card's AI-chat-changes line (tested against each plan's chatChanges). */
export const chatLine = (changes: number, period: Plan["period"]) => `${changes} AI chat change${changes === 1 ? "" : "s"}${period === "month" ? " a month" : ""}`;

export const PLANS: Record<PlanId, Plan> = {
  // No plan: nothing to make until the $1 trial or a plan starts. Clips and footage allow what the trial will (Creator),
  // so clips added before starting it aren't refused (lib/actions.ts, worker/process.ts).
  free: {
    id: "free",
    name: "No plan",
    tagline: "Start with the $1 trial",
    usd: { monthly: 0, yearlyPerMonth: 0 },
    inr: { monthly: 0, yearlyPerMonth: 0 },
    videos: 0,
    period: "lifetime",
    maxFootageMinutes: 15,
    maxClips: 30,
    resolution: "720p",
    watermark: true,
    maxVariations: 1,
    revisionsPerVideo: 0,
    directedEdits: 0,
    chatChanges: 0,
    priority: 0,
    appEditor: true,
    features: [],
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
    directedEdits: 5,
    chatChanges: 60,
    priority: 1,
    appEditor: false,
    features: ["30 videos every month", directorLine(5, "month"), chatLine(60, "month"), "Your AI drives KivoEdit via MCP + agent skill", "1080p, no watermark", "Up to 10 min of footage per video", "5 AI changes per video + unlimited exact edits", "View & download in KivoEdit (no in-app editor)"],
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
    directedEdits: 15,
    chatChanges: 60,
    priority: 2,
    appEditor: true,
    features: ["30 videos every month", directorLine(15, "month"), chatLine(60, "month"), "Edit in KivoEdit: AI chat + timeline editor", "Everything in Agent", "Up to 15 min of footage per video", "3 variations at once", `Captions in ${CAPTION_LANGUAGE_COUNT} languages`, "Caption AI included — 300 generations/month"],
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
    directedEdits: 40,
    chatChanges: 200,
    priority: 3,
    appEditor: true,
    features: ["100 videos every month", directorLine(40, "month"), chatLine(200, "month"), "Everything in Creator", "Up to 30 min of footage per video", "5 variations at once", "10 AI changes per video", "Priority rendering", "Caption AI included — 1,000 generations/month"],
  },
};

/**
 * The $1 trial: Creator for `days` with `videos` to make, then Creator's normal monthly price unless cancelled before
 * the trial ends. One per person. Must match the Whop plan behind WHOP_PLAN_TRIAL (initial price $1, a 3-day trial,
 * then the Creator price monthly) — always show the renewal price next to the offer. The quota holds a trial to
 * `videos` (lib/usage.ts); the plan's full allowance starts with the first paid month.
 */
export const TRIAL = { price: 1, days: 3, videos: 1, plan: "creator" as const };

/** The site's main button and where it goes: sign in, then straight to the trial's checkout (Plan & billing). */
export const TRIAL_CTA = `Start for $${TRIAL.price}`;
export const TRIAL_HREF = `/login?next=${encodeURIComponent("/app/billing?plan=trial")}`;

const videosWord = (n: number) => `${n} video${n === 1 ? "" : "s"}`;

/** The AI director's allowance as the quota counts it (lib/usage.ts): the $1 trial is held to its own videos. */
export const directedLimit = (plan: Plan, trial: boolean) => (trial ? Math.min(plan.directedEdits, TRIAL.videos) : plan.directedEdits);

/** The plan's AI chat changes as the quota counts them (lib/usage.ts): the $1 trial gets its videos' free changes. */
export const chatLimit = (plan: Plan, trial: boolean) => (trial ? Math.min(plan.chatChanges, TRIAL.videos * plan.revisionsPerVideo) : plan.chatChanges);

/**
 * The chat's note under a first edit made without the AI director because the plan's allowance was used
 * (worker/process.ts). `off` of the `total` videos the job made were made without it; `resets` is when the allowance
 * comes back (lib/usage.ts quota).
 */
export function directorUsedNote(q: { plan: Plan; trial: boolean; limit: number; resets: Date | null }, off: number, total: number): string {
  const who = off >= total ? (total > 1 ? "These videos were" : "This video was") : `${off} of these ${total} videos ${off === 1 ? "was" : "were"}`;
  const day = q.resets?.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  // A plan with more of them that the person can use the same way (from the app, a plan with the app editor).
  const next = orderedPlans().find((p) => PLAN_RANK[p.id] > PLAN_RANK[q.plan.id] && p.directedEdits > q.limit && (p.appEditor || !q.plan.appEditor));
  const more = next ? `${next.name} has ${next.directedEdits} a month` : null;
  if (q.trial) return `${who} made without the AI director: your trial's AI-directed ${q.limit === 1 ? "video is" : "videos are"} used. ${q.plan.name} starts${day ? ` on ${day}` : ""} with ${q.plan.directedEdits} a month.`;
  return `${who} made without the AI director: your ${q.limit} AI-directed videos this month are used. They're back${day ? ` on ${day}` : " next month"}${more ? `, or ${more}` : ""}.`;
}

/**
 * The plan's AI chat changes are used: the answer to a request in words (lib/actions.ts startRevision, and
 * worker/process.ts when another change used the last one first), or with `last`, the note under the change that used
 * the last one. `resets` is when they come back (lib/usage.ts quota). `via`: what still works for whoever asked, the
 * person in the app or their AI.
 */
export function chatUsedNote(q: { plan: Plan; trial: boolean; limit: number; resets: Date | null }, o: { last?: boolean; via?: "app" | "agent" } = {}): string {
  const day = q.resets?.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  // A plan with more of them that the person can use the same way (from the app, a plan with the app editor).
  const next = orderedPlans().find((p) => PLAN_RANK[p.id] > PLAN_RANK[q.plan.id] && p.chatChanges > q.limit && (p.appEditor || !q.plan.appEditor));
  const more = next ? `${next.name} has ${next.chatChanges} a month` : null;
  const changes = `AI chat change${q.limit === 1 ? "" : "s"}`;
  const whose = q.trial ? `your trial's ${q.limit} ${changes}` : `your ${q.limit} ${changes} this month`;
  const back = q.trial ? ` ${q.plan.name} starts${day ? ` on ${day}` : ""} with ${q.plan.chatChanges} a month.` : ` They're back${day ? ` on ${day}` : " next month"}${more ? `, or ${more}` : ""}.`;
  const still = o.via === "agent" ? " Exact edits (kivoedit_edit_timeline) and settings (kivoedit_restyle) still work." : " Quick fixes, the Style tab and timeline edits still work.";
  return `${o.last ? `That was the last of ${whose}.` : `You've used ${whose}.`}${back}${still}`;
}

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

/** Clips a video can start from: the most on any plan. */
export const maxClipsPaid = () => Math.max(...Object.values(PLANS).filter((p) => p.usd.monthly > 0).map((p) => p.maxClips));

/** What an account with no plan is told when it tries to make or change a video (lib/actions.ts → the paywall). */
export const NO_PLAN_MESSAGE = `Start your $${TRIAL.price} trial or pick a plan to make videos: ${TRIAL.days} days of ${PLANS[TRIAL.plan].name} for $${TRIAL.price}.`;

export const planOf = (id: string | null | undefined): Plan => PLANS[(id as PlanId) in PLANS ? (id as PlanId) : "free"];
export const orderedPlans = () => PLAN_ORDER.map((id) => PLANS[id]);

import { PLANS, TRIAL } from "@/lib/plans";

const usd = (v: number) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
const paid = [PLANS.agent, PLANS.creator, PLANS.pro];
const trialPlan = PLANS[TRIAL.plan];

export const FAQ: Array<{ q: string; a: string; group: "Product" | "Connect your AI" | "Plans & billing" | "Privacy" }> = [
  {
    group: "Product",
    q: "What is KivoEdit now?",
    a: "An all-in-one AI studio for creators: Caption AI, AI Scriptwriter, Title Generator and Viral Check in one place, on one plan. More tools are added step by step.",
  },
  {
    group: "Product",
    q: "Do I need experience?",
    a: "No. Type a topic or idea in plain words and the crew writes captions, a script and titles, then checks the hook before you post.",
  },
  { group: "Product", q: "What ideas work best?", a: "Any topic: workouts, trips, food, day-in-the-life, talking to camera, a story, a half-formed thought. One line is enough to start." },
  { group: "Product", q: "How long does a generation take?", a: "Usually seconds. Captions, scripts, titles and viral checks are ready to copy and post in a few minutes at most." },
  { group: "Product", q: "Does the tone adapt to my topic?", a: "Yes. Funny, serious, emotional or educational — captions and scripts are written in the tone your idea calls for, not one fixed style." },
  { group: "Product", q: "Are the tools included in my plan?", a: "Yes — every tool is included with Creator and Pro, with no separate prices. Creator includes 300 generations a month, Pro includes 1,000, shared across the tools." },
  { group: "Connect your AI", q: "Do I need my own AI to use KivoEdit?", a: "No. KivoEdit AI is built in on Creator and Pro, and in the $1 trial." },
  {
    group: "Plans & billing",
    q: `How does the $${TRIAL.price} trial work?`,
    a: `You pay $${TRIAL.price} and get ${trialPlan.name} for ${TRIAL.days} days with every tool included. After ${TRIAL.days} days it continues as ${trialPlan.name} at $${trialPlan.usd.monthly}/month, unless you cancel before then, in one click. One trial per person.`,
  },
  {
    group: "Plans & billing",
    q: "Is there a free plan?",
    a: `No. Instead, the $${TRIAL.price} trial lets you try every tool: ${TRIAL.days} days of ${trialPlan.name} for $${TRIAL.price}, and you can cancel in one click before it renews.`,
  },
  {
    group: "Plans & billing",
    q: "How much does KivoEdit cost?",
    a: `Start with the $${TRIAL.price} trial, or pick a plan. Billed monthly: ${paid.map((p) => `${p.name} ${usd(p.usd.monthly)}`).join(", ")} a month. Billed yearly: ${paid.map((p) => `${p.name} ${usd(p.usd.yearlyPerMonth)}`).join(", ")} a month. Creator and Pro include every tool.`,
  },
  { group: "Plans & billing", q: "What counts as a generation?", a: "One use of a tool — one caption set, one script, one title set or one viral check. Creator includes 300 a month, Pro includes 1,000, shared across the tools." },
  { group: "Plans & billing", q: "Can I cancel anytime?", a: "Yes, in one click. Your plan stays active until the end of the period you paid for." },
  { group: "Privacy", q: "Who owns my content?", a: "You do. Your ideas are used only to generate your captions, scripts and titles. We don't use them to train AI models." },
];

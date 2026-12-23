import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS, LANGUAGE_NAMES } from "@/engine/types";
import { chatLimit, maxClipsPaid, PLANS, TRIAL } from "@/lib/plans";

const usd = (v: number) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
const paid = [PLANS.agent, PLANS.creator, PLANS.pro];
const trialPlan = PLANS[TRIAL.plan];
const languages = CAPTION_LANGUAGES.map((l) => LANGUAGE_NAMES[l]);
const orList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}` : (xs[0] ?? ""));
const andList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : (xs[0] ?? ""));

export const FAQ: Array<{ q: string; a: string; group: "Product" | "Connect your AI" | "Plans & billing" | "Privacy" }> = [
  {
    group: "Product",
    q: "Can I fully edit a video in minutes with KivoEdit?",
    a: "Yes. Upload your raw clips, pick a template or let the AI decide, and KivoEdit cuts the best moments, adds captions word by word, music on the beat, a hook and motion graphics. A finished video is usually ready in a few minutes (styles that cut you out of the background take longer), and you can still change anything after: by chatting, or by hand on the timeline.",
  },
  {
    group: "Product",
    q: "Do I need editing experience?",
    a: "No. There is no timeline to learn and no preset to set up: you bring the footage and say what you want in plain words. If you like editing by hand, the timeline editor is there too, to trim and move shots and change text, captions and music.",
  },
  { group: "Product", q: "What footage works best?", a: `Normal phone clips — workouts, trips, food, nights out, day-in-the-life, talking to camera. Vertical or horizontal, with or without speech. Up to ${maxClipsPaid()} clips per video, or paste a Google Drive, Dropbox or direct video link.` },
  { group: "Product", q: "How long does an edit take?", a: "A few minutes for a short video once your clips finish uploading; longer videos take longer. Styles that cut you out of the background, like Headline or Velvet, take the longest: often 5 to 15 minutes for a 30-second video. You can leave the page while it edits. Changes from the chat are faster, because KivoEdit has already watched your footage." },
  { group: "Product", q: "Can I change the edit after it's made?", a: "As much as you like. In the chat, ask for anything you'd tell an editor: “make it 20 seconds”, “more zooms”, “start with the sunset”, “add a hook”, “no captions”, “switch to square”, “calmer music”. Or open the timeline and change it by hand. Every change becomes a new version, so you can always go back." },
  { group: "Product", q: "Can it edit videos with no one talking?", a: "Yes. Archive makes a story film from a voiceover with no one on screen, and with “AI decides” you can describe the edit in plain words (“cut my car clips to the beat”): KivoEdit cuts your footage to the music. No face needed." },
  { group: "Product", q: "Can it turn a long video into Shorts?", a: "Yes. Choose “Long video → Shorts”, drop one podcast, interview or vlog and pick 2 to 5 Shorts. Each one is a different moment that stands on its own, vertical, cut tight and captioned. Each Short counts as one video." },
  { group: "Product", q: "Can the captions be in another language?", a: `Yes: ${orList(languages)}, timed to the speech. Pick the language in the composer, or ask in the chat (“captions in Spanish”).` },
  { group: "Product", q: "Can KivoEdit work on a video I already edited?", a: "Yes — choose “Add captions”. KivoEdit keeps your cut, order and audio exactly, and adds captions, punch-in zooms and motion graphics on top. Great for podcasts, interviews and talking videos." },
  { group: "Product", q: "Which caption fonts can I use?", a: `${CAPTION_STYLE_IDS.length} caption styles, each with its own font, colors and animation — from Bold Pop and Impact to Comic, Bubble, Marker and Cinema. The preview uses the same font file as the export, so what you pick is what you get.` },
  { group: "Product", q: "What are the motion graphics?", a: "Kinetic hook titles, numbers that count up when you say them, callout labels, numbered lists, impact words, end cards and a progress bar. KivoEdit places them where they fit; you can turn them up, down or off." },
  { group: "Product", q: "Does it work for talking-head videos?", a: "Yes. The Talking head template keeps every phrase in order, removes pauses and filler words like “um”, and adds subtle punch-ins so the jump cuts feel intentional." },
  { group: "Product", q: "Can I paste a YouTube or TikTok link?", a: "Not yet — only use footage you own. Google Drive, Dropbox and direct video links work today; for other sites, download your video and upload the file." },
  { group: "Connect your AI", q: "What is MCP?", a: "MCP (Model Context Protocol) is a standard way for AI assistants to use tools. Connect KivoEdit once, then ask Claude, Codex, Cursor or ChatGPT to “make a 30-second reel from these clips” and it uses KivoEdit for you." },
  { group: "Connect your AI", q: "What is the agent skill?", a: "A ready-made SKILL.md you add to Claude Code, Codex or Cursor. It teaches your agent how to edit with KivoEdit — uploads, templates, caption fonts, Shorts and follow-up changes — so you can just ask for the video." },
  { group: "Connect your AI", q: "Why is the Agent plan cheaper?", a: "On the Agent plan your own AI runs the conversation and KivoEdit does the watching, cutting and rendering. Editing inside KivoEdit (chat, timeline, quick fixes) is on Creator and Pro." },
  { group: "Connect your AI", q: "Do I need my own AI to use KivoEdit?", a: "No. KivoEdit AI is built in on Creator and Pro, and in the $1 trial — the chat inside the editor does everything. Connecting your own AI is optional (and the whole point of the Agent plan)." },
  {
    group: "Plans & billing",
    q: `How does the $${TRIAL.price} trial work?`,
    a: `You pay $${TRIAL.price} and get ${trialPlan.name} for ${TRIAL.days} days with ${TRIAL.videos} video${TRIAL.videos === 1 ? "" : "s"} to make: the full editor, every style and template, and changes by chatting. After ${TRIAL.days} days it continues as ${trialPlan.name} at $${trialPlan.usd.monthly}/month with ${trialPlan.videos} videos a month, unless you cancel before then, in one click. One trial per person.`,
  },
  {
    group: "Plans & billing",
    q: "Is there a free plan?",
    a: `No. Instead, the $${TRIAL.price} trial lets you try everything on your own footage: ${TRIAL.days} days of ${trialPlan.name} for $${TRIAL.price}, and you can cancel in one click before it renews.`,
  },
  {
    group: "Plans & billing",
    q: "How much does KivoEdit cost?",
    a: `Start with the $${TRIAL.price} trial, or pick a plan. Billed monthly: ${paid.map((p) => `${p.name} ${usd(p.usd.monthly)}`).join(", ")} a month. Billed yearly: ${paid.map((p) => `${p.name} ${usd(p.usd.yearlyPerMonth)}`).join(", ")} a month. Every plan counts finished videos, and failed edits never count.`,
  },
  {
    group: "Plans & billing",
    q: "What does the AI director do?",
    a: `On a video of someone talking, the AI director makes your edit in the style you picked, using that style's own editing skill, then watches the result and fixes what it sees. It's included on ${andList(paid.map((p) => `${p.directedEdits} videos a month on ${p.name}`))}, and on the $${TRIAL.price} trial's video. After those, videos get KivoEdit's standard AI edit, and you can still change any video by chatting. Videos with no one talking, like car or gym edits, don't use it.`,
  },
  { group: "Plans & billing", q: "What counts as a video?", a: "Each finished edit (or each variation) is one video. Every video includes free changes (5 on Agent and Creator, 10 on Pro). Failed edits never count." },
  {
    group: "Plans & billing",
    q: "How many changes can I ask for in the chat?",
    a: `Each request in words that changes your video, in KivoEdit's chat or from your own AI, uses one AI chat change: ${andList(paid.map((p) => `${p.name} ${p.chatChanges} a month`))} (the $${TRIAL.price} trial includes ${chatLimit(trialPlan, true)}). Answers that change nothing don't use one, and quick fixes, the Style tab and timeline edits never do. Once they're used, all of those still work, and they come back with the next month.`,
  },
  { group: "Plans & billing", q: "Can I cancel anytime?", a: "Yes, in one click. Your plan stays active until the end of the period you paid for. No credits that expire in confusing ways." },
  { group: "Privacy", q: "Who owns my videos?", a: "You do. Your clips are used only to make your videos. We don't use your footage to train AI models." },
  { group: "Privacy", q: "How long do you keep my clips?", a: "Raw clips are deleted automatically 7 days after your last edit on a video (you can still download the finished video). Delete a project anytime to remove its clips and videos right away." },
];

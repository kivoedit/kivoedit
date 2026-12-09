import type { EmojiPop, Graphic, TimelineWord } from "./types";

/**
 * Emoji pops: a 3D emoji springs up above the captions on a word that has one ("money" 💰, "brain" 🧠, "fast" 🚀),
 * the way Submagic, OpusClip and Captions do it. The images are Microsoft's Fluent Emoji 3D (MIT licence), fetched
 * once by scripts/emoji-fetch.ts into assets/emoji (192 px PNG with transparency). Pure (the planner runs in the browser
 * preview too); the files themselves are found through engine/emoji-files.ts.
 */
export interface EmojiDef {
  /** File name in assets/emoji (without .png). */
  id: string;
  /** Folder name in microsoft/fluentui-emoji/assets. */
  fluent: string;
  /** Words that bring it up (matched on the lower-case word without punctuation). */
  re: RegExp;
}

export const EMOJIS: EmojiDef[] = [
  { id: "money-bag", fluent: "Money bag", re: /^(money|cash|rich|wealth|wealthy|profits?|revenue|income|salary|millionaires?|billionaires?|rupees?|dollars?|bucks|lakhs?|crores?)$/ },
  { id: "money-wings", fluent: "Money with wings", re: /^(spend(ing)?|spent|wasted?|expensive|bills?|debt|broke|costs?)$/ },
  { id: "chart-up", fluent: "Chart increasing", re: /^(grow(th|ing)?|grew|increase[ds]?|double[ds]?|tripled?|results?|gains?|views|followers|subscribers|scale[ds]?|scaling)$/ },
  { id: "chart-down", fluent: "Chart decreasing", re: /^(decline[ds]?|drop(ped)?|fell|losses|lost|crash(ed)?|plummet(ed)?|down)$/ },
  { id: "rocket", fluent: "Rocket", re: /^(fast|faster|launch(ed)?|rocket|skyrocket(ed)?|boost(ed)?|explode[ds]?|blew|viral|takeoff|speed)$/ },
  { id: "fire", fluent: "Fire", re: /^(fire|hot|lit|burn(ing|ed)?|insane|crazy|amazing|incredible|best)$/ },
  { id: "hundred", fluent: "Hundred points", re: /^(100|hundred|percent|totally|absolutely|guaranteed|always)$/ },
  { id: "alarm-clock", fluent: "Alarm clock", re: /^(morning|wake|woke|alarm|early|am|5am|6am)$/ },
  { id: "hourglass", fluent: "Hourglass not done", re: /^(time|minutes|hours|deadline|wait(ing)?|patience|later|years|months|weeks|days)$/ },
  { id: "brain", fluent: "Brain", re: /^(brain|mind|think(ing)?|smart|intelligence|psychology|learn(ed|ing)?|memory|focus)$/ },
  { id: "light-bulb", fluent: "Light bulb", re: /^(idea|ideas|tip|tips|hack|hacks|trick|tricks|realized?|lesson|lessons|secret|secrets)$/ },
  { id: "heart", fluent: "Red heart", re: /^(love|loved|loving|heart|care|passion|favou?rite)$/ },
  { id: "heart-eyes", fluent: "Smiling face with heart-eyes", re: /^(beautiful|gorgeous|cute|adorable|obsessed|dream)$/ },
  { id: "joy", fluent: "Face with tears of joy", re: /^(funny|hilarious|laugh(ed|ing)?|joke|jokes|lol|lmao)$/ },
  { id: "exploding-head", fluent: "Exploding head", re: /^(mind|mindblowing|shocking|unbelievable|genius|blown)$/ },
  { id: "scream", fluent: "Face screaming in fear", re: /^(scary|scared|horror|terrifying|afraid|fear|panic|shocked)$/ },
  { id: "thinking", fluent: "Thinking face", re: /^(why|question|wonder(ed|ing)?|confused|hmm|maybe|curious)$/ },
  { id: "eyes", fluent: "Eyes", re: /^(look|watch|see|notice|attention|eyes|spotted)$/ },
  { id: "clap", fluent: "Clapping hands", re: /^(congrats|congratulations|proud|respect|applause|bravo|well)$/ },
  { id: "muscle", fluent: "Flexed biceps", re: /^(strong|stronger|strength|gym|workout|muscles?|discipline|power|lift(ing)?|train(ing)?|fitness)$/ },
  { id: "pray", fluent: "Folded hands", re: /^(please|thank|thanks|grateful|gratitude|blessed|hope)$/ },
  { id: "thumbs-up", fluent: "Thumbs up", re: /^(good|great|yes|agree|approved|okay|ok|like|nice)$/ },
  { id: "thumbs-down", fluent: "Thumbs down", re: /^(bad|worst|terrible|awful|dislike|hate)$/ },
  { id: "check", fluent: "Check mark button", re: /^(done|correct|right|completed?|finished|checked|yes|works|working)$/ },
  { id: "cross", fluent: "Cross mark", re: /^(wrong|mistakes?|never|stop|avoid|don't|dont|no|not)$/ },
  { id: "warning", fluent: "Warning", re: /^(warning|careful|danger|dangerous|risk|risky|beware|caution)$/ },
  { id: "target", fluent: "Bullseye", re: /^(goal|goals|target|aim|focus|precise|exactly|mission)$/ },
  { id: "trophy", fluent: "Trophy", re: /^(win|wins|won|winner|winning|champions?|victory|award|first)$/ },
  { id: "party", fluent: "Party popper", re: /^(party|celebrate[ds]?|celebration|birthday|launched|finally)$/ },
  { id: "gift", fluent: "Wrapped gift", re: /^(gift|gifts|free|bonus|giveaway|present)$/ },
  { id: "phone", fluent: "Mobile phone", re: /^(phone|phones|iphone|android|app|apps|mobile|scroll(ing)?|texts?)$/ },
  { id: "laptop", fluent: "Laptop", re: /^(laptop|computer|online|website|code|coding|software|email|emails|work(ing)?)$/ },
  { id: "robot", fluent: "Robot", re: /^(ai|robot|robots|chatgpt|claude|gemini|automation|automated|bot|bots|agent|agents)$/ },
  { id: "camera", fluent: "Camera with flash", re: /^(photo|photos|picture|pictures|camera|selfie|instagram)$/ },
  { id: "movie-camera", fluent: "Movie camera", re: /^(video|videos|film|filming|youtube|content|record(ing)?|edit(ing)?|reels?|shorts|tiktok)$/ },
  { id: "music", fluent: "Musical notes", re: /^(music|song|songs|sing(ing)?|beat|beats|playlist)$/ },
  { id: "books", fluent: "Books", re: /^(book|books|read(ing)?|study(ing)?|school|college|university|exam|exams)$/ },
  { id: "memo", fluent: "Memo", re: /^(write|writing|wrote|notes|plan|plans|list|journal|script)$/ },
  { id: "calendar", fluent: "Calendar", re: /^(calendar|schedule|weekly|daily|monday|friday|weekend|today|tomorrow)$/ },
  { id: "house", fluent: "House", re: /^(home|house|apartment|room|rent|family)$/ },
  { id: "office", fluent: "Office building", re: /^(office|company|companies|business|businesses|job|jobs|career|boss|corporate)$/ },
  { id: "airplane", fluent: "Airplane", re: /^(travel(ing|led)?|trip|flight|flights|fly|abroad|vacation|holiday)$/ },
  { id: "globe", fluent: "Globe showing americas", re: /^(world|global|globally|everywhere|country|countries|international)$/ },
  { id: "beach", fluent: "Beach with umbrella", re: /^(beach|summer|ocean|island|sea|relax(ing)?)$/ },
  { id: "sun", fluent: "Sun", re: /^(sun|sunny|sunshine|sunrise|bright)$/ },
  { id: "moon", fluent: "Crescent moon", re: /^(night|tonight|sleep(ing)?|bed|midnight|late)$/ },
  { id: "star", fluent: "Star", re: /^(star|stars|famous|celebrity|rating|reviews?|quality)$/ },
  { id: "sparkles", fluent: "Sparkles", re: /^(magic|magical|new|clean|perfect|glow(ing)?|aesthetic|shiny|transform(ed|ation)?)$/ },
  { id: "zap", fluent: "High voltage", re: /^(energy|electric|instant|instantly|quick|quickly|powerful|charged?)$/ },
  { id: "gem", fluent: "Gem stone", re: /^(value|valuable|premium|luxury|rare|diamond|gold|golden|priceless)$/ },
  { id: "crown", fluent: "Crown", re: /^(king|queen|boss|leader|top|ruler|royal|goat)$/ },
  { id: "key", fluent: "Key", re: /^(key|unlock(ed)?|access|solution|answer)$/ },
  { id: "lock", fluent: "Locked", re: /^(locked|private|security|secure|password|privacy)$/ },
  { id: "search", fluent: "Magnifying glass tilted left", re: /^(search|research|find|found|discover(ed)?|google|seo)$/ },
  { id: "coffee", fluent: "Hot beverage", re: /^(coffee|tea|cafe|caffeine|espresso|latte)$/ },
  { id: "pizza", fluent: "Pizza", re: /^(pizza|food|eat|eating|ate|hungry|dinner|lunch|snack)$/ },
  { id: "salad", fluent: "Green salad", re: /^(healthy|diet|salad|vegetables|veggies|nutrition|protein)$/ },
  { id: "water", fluent: "Droplet", re: /^(water|drink|hydrate|hydrated|sweat|sweating)$/ },
  { id: "running", fluent: "Person running", re: /^(run|running|ran|runner|marathon|cardio|jog(ging)?)$/ },
  { id: "meditate", fluent: "Person in lotus position", re: /^(calm|peace|peaceful|meditate|meditation|breathe|breathing|mindful(ness)?|stress)$/ },
  { id: "cool", fluent: "Smiling face with sunglasses", re: /^(cool|confident|confidence|swag|chill|easy|simple)$/ },
  { id: "cold", fluent: "Cold face", re: /^(cold|freezing|ice|winter|frozen)$/ },
  { id: "skull", fluent: "Skull", re: /^(dead|dying|died|kill(ed|ing)?|deadly|rip)$/ },
  { id: "handshake", fluent: "Handshake", re: /^(deal|deals|partner|partners|partnership|team|together|clients?|customers?)$/ },
  { id: "speech", fluent: "Speech balloon", re: /^(talk|talking|said|say|conversation|chat|comment|comments|ask(ed)?)$/ },
  { id: "megaphone", fluent: "Megaphone", re: /^(announce(ment)?|marketing|ads?|advertising|promote|promotion|brand|share)$/ },
  { id: "bell", fluent: "Bell", re: /^(subscribe|notification|notifications|reminder|remind)$/ },
  { id: "stop", fluent: "Stop sign", re: /^(stop|quit|pause|enough|halt)$/ },
  { id: "question", fluent: "Red question mark", re: /^(what|how|question|questions|asked|wondering)$/ },
  { id: "exclamation", fluent: "Red exclamation mark", re: /^(important|attention|must|crucial|critical|urgent)$/ },
  { id: "seedling", fluent: "Seedling", re: /^(start(ing|ed)?|beginner|beginners|begin|small|habit|habits|consistency|consistent)$/ },
  { id: "cart", fluent: "Shopping cart", re: /^(buy|bought|shop|shopping|store|amazon|order|ordered|sale|sales)$/ },
  { id: "card", fluent: "Credit card", re: /^(card|pay|paid|payment|payments|price|pricing|subscription)$/ },
  { id: "stopwatch", fluent: "Stopwatch", re: /^(seconds|second|timer|record|fastest|sprint)$/ },
  { id: "car", fluent: "Automobile", re: /^(car|cars|drive|driving|drove|road|uber)$/ },
  { id: "game", fluent: "Video game", re: /^(game|games|gaming|gamer|play(ing)?|level)$/ },
  { id: "popcorn", fluent: "Popcorn", re: /^(movie|movies|netflix|story|drama|series|show)$/ },
  { id: "steam", fluent: "Face with steam from nose", re: /^(angry|mad|annoyed|frustrated|frustrating|rage)$/ },
  { id: "sob", fluent: "Loudly crying face", re: /^(cry|crying|cried|sad|tears|heartbroken|painful)$/ },
  { id: "sweat-smile", fluent: "Grinning face with sweat", re: /^(awkward|oops|nervous|embarrassing|embarrassed)$/ },
  { id: "raised-hands", fluent: "Raising hands", re: /^(finally|yay|hooray|amazing|blessed|yes)$/ },
  { id: "broken-heart", fluent: "Broken heart", re: /^(breakup|heartbreak|ex|divorce|lonely|alone)$/ },
  { id: "money-mouth", fluent: "Money-mouth face", re: /^(paid|earn(ed|ing|s)?|profit|passive|commission)$/ },
  { id: "shush", fluent: "Shushing face", re: /^(secret|secrets|quiet|hidden|nobody|shh)$/ },
  { id: "monocle", fluent: "Face with monocle", re: /^(analy[sz]e|analysis|details?|data|interesting|actually|research)$/ },
  { id: "flushed", fluent: "Flushed face", re: /^(wow|whoa|omg|really|seriously|wait)$/ },
  { id: "partying", fluent: "Partying face", re: /^(weekend|fun|vibes|party|celebrate)$/ },
  { id: "palette", fluent: "Artist palette", re: /^(design|designs|art|artist|creative|creativity|color|colors|colour)$/ },
  { id: "pill", fluent: "Pill", re: /^(health|doctor|medicine|sick|vitamins?|supplements?)$/ },
  { id: "dog", fluent: "Dog face", re: /^(dog|dogs|puppy|pet|pets)$/ },
  { id: "cat", fluent: "Cat face", re: /^(cat|cats|kitten)$/ },
  { id: "baby", fluent: "Baby", re: /^(baby|babies|kid|kids|child|children|toddler)$/ },
  { id: "goat", fluent: "Goat", re: /^(goat|greatest|legend|legendary)$/ },
  { id: "bank", fluent: "Bank", re: /^(bank|banks|loan|loans|invest(ing|ment|ments)?|stocks?|savings?|finance|financial)$/ },
  { id: "chart-bar", fluent: "Bar chart", re: /^(stats|statistics|numbers|metrics|analytics|chart|percentage)$/ },
  { id: "sleeping", fluent: "Sleeping face", re: /^(tired|sleepy|exhausted|boring|bored|lazy|nap)$/ },
  { id: "muscle-arm", fluent: "Mechanical arm", re: /^(tool|tools|build|building|built|engineer|engineering|automate)$/ },
];

const clean = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}']+$/gu, "");

/** Words too common to carry an emoji on their own even though they match ("no", "not", "like", "right"…). */
const WEAK = new Set(["no", "not", "yes", "like", "right", "good", "time", "what", "how", "look", "see", "say", "said", "first", "top", "new", "work", "working", "play", "well", "down", "late", "show", "level", "story", "talk", "start", "small", "easy", "simple", "best", "ok", "okay", "really", "actually", "wait", "data", "card", "second", "seconds", "today", "share", "drink"]);

/** The emoji a word brings up, if any. `strong` = only words that clearly name the thing. */
export function emojiFor(word: string, strong = false): EmojiDef | null {
  const w = clean(word);
  if (w.length < 2 || (strong && WEAK.has(w))) return null;
  if (/^[$₹€£]\d/.test(w)) return EMOJIS.find((e) => e.id === "money-bag") ?? null;
  return EMOJIS.find((e) => e.re.test(w)) ?? null;
}

/**
 * Pick the emoji moments for an edit: at most one per spoken phrase, a few seconds apart, never over a graphic that
 * already sits in the middle of the frame (numbers, lists, giant words) or the opening hook. `picked`: the AI planner's
 * emoji for each anchored word ("clip@second", EDL.picks), used instead of the English word lists.
 */
export function planEmojis(
  words: TimelineWord[],
  graphics: Graphic[],
  duration: number,
  o: { spacing?: number; keywords?: Set<string>; picked?: ReadonlyMap<string, string> } = {},
): EmojiPop[] {
  const spacing = o.spacing ?? 3.2;
  const busy = graphics.filter((g) => g.type === "number" || g.type === "list" || g.type === "emphasis" || g.type === "hook");
  const free = (a: number, b: number) => !busy.some((g) => g.start < b + 0.2 && g.end > a - 0.2);
  const out: EmojiPop[] = [];
  let last = -Infinity;
  let lastId = "";
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    if (w.start < 1.4 || w.start > duration - 0.9 || w.start - last < spacing) continue;
    const key = `${w.assetId}@${Math.round(w.src * 1000) / 1000}`;
    // The AI planner's picks (any language) when it made them; else the word lists.
    const def = o.picked ? (EMOJIS.find((e) => e.id === o.picked!.get(key)) ?? null) : emojiFor(w.text, !o.keywords?.has(key));
    if (!def || def.id === lastId) continue;
    // Stay up until the phrase pauses (or ~1.6 s), never past the next emoji's earliest spot.
    let end = w.end + 0.6;
    for (let j = i + 1; j < words.length && words[j]!.start - words[j - 1]!.end < 0.35 && words[j]!.end < w.start + 1.8; j++) end = words[j]!.end + 0.2;
    end = Math.min(duration - 0.05, Math.max(w.start + 0.9, Math.min(end, w.start + 1.9)));
    if (!free(w.start, end)) continue;
    out.push({ start: Math.round(w.start * 1000) / 1000, end: Math.round(end * 1000) / 1000, emoji: def.id, word: clean(w.text) });
    last = w.start;
    lastId = def.id;
  }
  return out;
}

import { captionLanguageRequest } from "./language";
import { CAPTION_STYLE_IDS, type CaptionStyleId, type EDL, type EditOptions, type Graphic, type ManualEdit } from "./types";

/**
 * Chat requests the editor applies at once, with no AI and no wait: plain-words changes a hand edit can make
 * (engine/types.ts: ManualEdit). The editor plays the result in the live preview straight away and saves it as a
 * free hand edit. Anything it doesn't fully understand ("bigger captions and make it punchier") goes to the AI
 * whole, which answers the simple parts the same way (engine/plan-revise.ts: quickTweaks). Pure: runs in the browser.
 */
export interface InstantEdit {
  edit: ManualEdit;
  /** What changed, in a few words each, for the chat. */
  done: string[];
}

type Context = { options: Pick<EditOptions, "captions" | "emojis" | "zooms" | "broll" | "sfx" | "aspect">; edl: Pick<EDL, "music" | "graphics" | "originalAudioVolume"> };

const CAPS = "(?:captions?|subtitles?|subs)";
const OFF = "(?:no|remove|delete|without|turn off|switch off|hide|stop|drop|disable|get rid of|take out|take off|kill)";
const ON = "(?:add|turn on|switch on|show|put|enable|bring back|i want|with|use)";

/** Words that carry no request of their own ("can you please make the captions bigger"). */
const FILLER = new Set(
  "please pls plz can could would will you u make it its it's the a an all any some bit little lot much more slightly just also and then too now i want wanna like me my video edit clip this that these those way kind of to be is are so thanks thank ok okay hey bro yeah yes do let lets let's we our them they there here again instead one ones in on at for with from up down turn set keep give get go change switch put move place position".split(
    " ",
  ),
);

const STYLE_WORDS: Record<CaptionStyleId, string> = {
  bold: "bold",
  karaoke: "karaoke",
  minimal: "minimal|simple|clean",
  boxed: "boxed|box",
  neon: "neon|glowing",
  classic: "classic",
  impact: "impact",
  cinema: "cinema|cinematic|movie",
  comic: "comic|cartoon",
  bubble: "bubble|bubbly",
  marker: "marker|handwritten|hand-written",
  retro: "retro|vintage",
};

const GRAPHIC_WORDS: Array<[RegExp, Graphic["type"][] | "all", string]> = [
  [/\b(?:motion graphics|graphics|text overlays?|on-screen text|overlays|titles|all (?:the )?text|all text)\b/, "all", "motion graphics"],
  [/\b(?:hook|opening text|title at the start)\b/, ["hook"], "hook"],
  [/\b(?:callouts?|labels?)\b/, ["callout"], "callouts"],
  [/\b(?:big words?|emphasis|pop-up words?)\b/, ["emphasis"], "big words"],
  [/\b(?:end card|call to action|cta|ending text)\b/, ["cta"], "end card"],
  [/\b(?:progress bar|progress)\b/, ["progress"], "progress bar"],
];

export function instantEdit(text: string, ctx: Context): InstantEdit | null {
  let t = ` ${text.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}:'\- ]+/gu, " ").replace(/\s+/g, " ")} `;
  // Translated captions, new footage choices, a new cut, other music: the AI's job.
  const lang = captionLanguageRequest(text);
  if (lang) return null;
  const edit: ManualEdit = {};
  const done: string[] = [];
  const take = (re: RegExp) => {
    const m = t.match(re);
    if (!m) return null;
    t = t.replace(re, " ");
    return m;
  };
  const captions = (patch: NonNullable<ManualEdit["captions"]>) => (edit.captions = { ...edit.captions, ...patch });

  // Captions: off / on, then what changes about them. A message about the captions can change several things in any
  // order, sharing one "captions" ("bigger captions at the top", "captions bold and smaller"), so each change is found
  // by its own words. Whatever is left that isn't understood still sends the whole message to the AI.
  const aboutCaptions = new RegExp(`\\b${CAPS}\\b`).test(t);
  if (take(new RegExp(`\\b${OFF} (?:the )?${CAPS}\\b|\\b${CAPS} (?:off|away)\\b`))) {
    captions({ enabled: false });
    done.push("captions off");
  } else if (!ctx.options.captions.enabled && take(new RegExp(`\\b${ON} (?:the )?${CAPS}(?: back)?\\b|\\b${CAPS} (?:on|back)\\b`))) {
    captions({ enabled: true });
    done.push("captions on");
  }
  if (aboutCaptions) {
    const style = (id: CaptionStyleId) => {
      captions({ enabled: true, style: id });
      done.push(`${id} captions`);
    };
    // A style's other names ("clean", "movie") count only next to the word captions: alone they can mean anything.
    let styled = CAPTION_STYLE_IDS.find((id) => take(new RegExp(`\\b(?:${STYLE_WORDS[id]})(?: style)? ${CAPS}\\b|\\b${CAPS}(?: style)? (?:to )?(?:${STYLE_WORDS[id]})\\b`)));
    if (styled) style(styled);
    const size = ctx.options.captions.size ?? 1;
    if (take(/\b(?:bigger|larger|huge|giant|increase)\b/)) {
      captions({ enabled: true, size: Math.min(1.6, Math.round(size * 1.25 * 100) / 100) });
      done.push("bigger captions");
    } else if (take(/\b(?:smaller|tiny|decrease)\b/)) {
      captions({ enabled: true, size: Math.max(0.6, Math.round((size / 1.25) * 100) / 100) });
      done.push("smaller captions");
    }
    const at = take(/\b(?:at|to|on|in|near)(?: the)? (top|middle|center|centre|bottom)(?: of the (?:screen|frame|video))?\b|\bup (top)\b|\b(top|middle|center|centre|bottom)\b/);
    if (at) {
      const where = (at[1] ?? at[2] ?? at[3] ?? "").replace(/center|centre/, "middle") as "top" | "middle" | "bottom";
      captions({ enabled: true, position: where });
      done.push(`captions at the ${where}`);
    }
    // A style by its own name needs no "captions" beside it ("captions at the bottom, karaoke").
    if (!styled) {
      styled = CAPTION_STYLE_IDS.find((id) => take(new RegExp(`\\b${id}(?: style)?\\b`)));
      if (styled) style(styled);
    }
    t = t.replace(new RegExp(`\\b${CAPS}\\b|\\b(?:size|font)\\b`, "g"), " ");
  }

  // Finishing switches.
  const finish = (key: "emojis" | "zooms" | "broll", words: string, label: string) => {
    if (take(new RegExp(`\\b${OFF} (?:the )?(?:${words})\\b|\\b(?:${words}) off\\b`))) {
      edit.finish = { ...edit.finish, [key]: false };
      done.push(`no ${label}`);
    } else if (!ctx.options[key] && take(new RegExp(`\\b(?:${ON}|more) (?:some )?(?:${words})(?: back)?\\b`))) {
      edit.finish = { ...edit.finish, [key]: true };
      done.push(label);
    }
  };
  finish("emojis", "emojis?", "emojis");
  finish("zooms", "zooms?|zoom-ins?|punch-ins?|zoom ins?", "zooms");
  finish("broll", "b-roll|broll|b roll|cutaways?|stock footage", "B-roll");
  if (take(new RegExp(`\\b${OFF} (?:the )?(?:sound effects|sfx|sounds|whooshes)\\b|\\b(?:sound effects|sfx) off\\b`))) {
    edit.sfx = false;
    done.push("no sound effects");
  } else if (!ctx.options.sfx && take(new RegExp(`\\b${ON} (?:some )?(?:sound effects|sfx|whooshes)(?: back)?\\b`))) {
    edit.sfx = true;
    done.push("sound effects");
  }

  // Music: off, back on, a new track, louder or quieter.
  const MUSIC = "(?:music|song|track|soundtrack|background music|beat)";
  const vol = ctx.edl.music?.volume ?? 1;
  if (take(new RegExp(`\\b(?:${OFF}|mute) (?:the )?${MUSIC}\\b|\\b${MUSIC} off\\b`))) {
    edit.music = { enabled: false };
    done.push("no music");
  } else if (take(new RegExp(`\\b(?:new|different|another|other|change|swap|switch)(?: the)? ${MUSIC}\\b`))) {
    edit.music = { enabled: true, reroll: true };
    done.push("new music");
  } else if (!ctx.edl.music && take(new RegExp(`\\b${ON} (?:the |some )?${MUSIC}(?: back)?\\b|\\b${MUSIC} (?:back )?on\\b`))) {
    edit.music = { enabled: true };
    done.push("music back on");
  } else if (ctx.edl.music && take(new RegExp(`\\b(?:louder|turn up|increase|raise)(?: the)? ${MUSIC}\\b|\\b${MUSIC}(?: \\w+){0,2} (?:louder|up)\\b`))) {
    edit.music = { volume: Math.min(1.5, Math.round(vol * 1.3 * 100) / 100) };
    done.push("louder music");
  } else if (ctx.edl.music && take(new RegExp(`\\b(?:quieter|softer|lower|turn down|decrease|reduce)(?: the)? ${MUSIC}\\b|\\b${MUSIC}(?: \\w+){0,2} (?:quieter|softer|lower|down)\\b`))) {
    edit.music = { volume: Math.max(0.1, Math.round(vol * 0.7 * 100) / 100) };
    done.push("quieter music");
  }

  // The clips' own sound (the voice).
  const VOICE = "(?:voice|voices|original audio|original sound|clip audio|clip sound|speech|talking|vocals)";
  const own = ctx.edl.originalAudioVolume ?? 1;
  if (take(new RegExp(`\\b(?:mute|${OFF})(?: the)? ${VOICE}\\b`))) {
    edit.originalAudioVolume = 0;
    done.push("original sound muted");
  } else if (take(new RegExp(`\\b(?:louder|turn up|increase|raise|boost)(?: the)? ${VOICE}\\b|\\b${VOICE}(?: \\w+){0,2} (?:louder|up)\\b`))) {
    edit.originalAudioVolume = Math.min(2, Math.round(Math.max(0.3, own) * 1.3 * 100) / 100);
    done.push("louder voice");
  } else if (take(new RegExp(`\\b(?:quieter|softer|lower|turn down|decrease|reduce)(?: the)? ${VOICE}\\b|\\b${VOICE}(?: \\w+){0,2} (?:quieter|softer|lower|down)\\b`))) {
    edit.originalAudioVolume = Math.max(0, Math.round(own * 0.7 * 100) / 100);
    done.push("quieter voice");
  }

  // Format.
  const shape = take(
    /\b(?:switch|change|make|turn|convert|go)?(?: it| the video)?(?: to| into)?(?: a)? (square|1:1|vertical|portrait|9:16|tiktok|reels?|shorts|landscape|horizontal|widescreen|16:9|youtube)(?: format| video| size| shape)?\b/,
  );
  if (shape) {
    const w = shape[1]!;
    const aspect = /square|1:1/.test(w) ? "1:1" : /landscape|horizontal|widescreen|16:9|youtube/.test(w) ? "16:9" : "9:16";
    if (aspect !== ctx.options.aspect) {
      edit.aspect = aspect;
      done.push(aspect === "1:1" ? "square" : aspect === "16:9" ? "landscape" : "vertical");
    }
  }

  // Text and graphics taken away.
  const graphics = ctx.edl.graphics ?? [];
  if (graphics.length && new RegExp(`\\b${OFF}\\b`).test(t)) {
    for (const [re, types, label] of GRAPHIC_WORDS) {
      if (!re.test(t)) continue;
      const keep = types === "all" ? [] : (edit.graphics ?? graphics).filter((g) => !types.includes(g.type));
      if (types !== "all" && keep.length === (edit.graphics ?? graphics).length) continue;
      t = t.replace(re, " ");
      edit.graphics = keep;
      done.push(`no ${label}`);
    }
    if (edit.graphics) t = t.replace(new RegExp(`\\b${OFF}\\b`, "g"), " ");
  }

  // Everything asked for must be understood: any word left that isn't filler goes to the AI, whole.
  const left = t
    .replace(new RegExp(`\\b${OFF}\\b|\\b${ON}\\b`, "g"), " ")
    .split(" ")
    .filter((w) => w && !FILLER.has(w));
  if (left.length || !done.length) return null;
  return { edit, done };
}

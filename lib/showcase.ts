import type { CaptionStyleId, Vibe } from "@/engine/types";
import local from "./showcase-local.json";

/**
 * Footage for the marketing site. Raw clips are free-license stock videos from Pexels (pexels.com/license — free for
 * commercial use, no attribution required; credited anyway in `author`). Until `npm run showcase` renders Volt edits
 * of them into public/showcase (see scripts/build-showcase.ts), the site streams the raw clips from Pexels and draws
 * the captions on top in the browser, in the same styles Volt burns into real exports.
 */
export interface ShowcaseClip {
  id: string;
  vibe: Vibe;
  caption: CaptionStyleId;
  /** Spoken/caption line shown word by word. */
  words: string[];
  /** Hook text a motion graphic would show at the start. */
  hook?: string;
  tag: string;
  src: string;
  poster: string;
  /** True once src points at a Volt-rendered edit (captions/graphics already burned in). */
  edited: boolean;
  /** Original clip (for the build script) and credit. */
  sourceUrl: string;
  page: string;
  author: string;
}

type Raw = Omit<ShowcaseClip, "src" | "poster" | "edited"> & { web: string; posterImg: string };

const V = (id: string, file: string) => `https://videos.pexels.com/video-files/${id}/${file}`;
const P = (id: string, name: string) => `https://images.pexels.com/videos/${id}/${name}?auto=compress&cs=tinysrgb&w=360&h=640&fit=crop`;

const RAW: Raw[] = [
  { id: "talk1", vibe: "talking", caption: "bold", words: ["nobody", "tells", "you", "this", "about", "starting"], hook: "3 things I wish I knew", tag: "Talking head", web: V("8135207", "8135207-sd_540_960_25fps.mp4"), sourceUrl: V("8135207", "8135207-hd_720_1280_50fps.mp4"), posterImg: P("8135207", "pexels-photo-8135207.jpeg"), page: "https://www.pexels.com/video/8135207/", author: "ANTONI SHKRABA production" },
  { id: "fitness1", vibe: "fitness", caption: "bold", words: ["leg", "day", "never", "skip", "it"], hook: "DAY 47", tag: "Gym", web: V("35585591", "15079553_540_960_30fps.mp4"), sourceUrl: V("35585591", "15079558_720_1280_30fps.mp4"), posterImg: P("35585591", "pexels-photo-35585591.jpeg"), page: "https://www.pexels.com/video/35585591/", author: "khezez" },
  { id: "beach", vibe: "aesthetic", caption: "minimal", words: ["slow", "mornings", "by", "the", "sea"], tag: "Travel", web: V("17968216", "17968216-sd_540_960_30fps.mp4"), sourceUrl: V("17968216", "17968216-hd_720_1280_30fps.mp4"), posterImg: P("17968216", "pexels-photo-17968216.jpeg"), page: "https://www.pexels.com/video/17968216/", author: "Teju" },
  { id: "podcast", vibe: "talking", caption: "karaoke", words: ["the", "best", "advice", "I", "ever", "got"], tag: "Podcast clip", web: V("6948555", "6948555-sd_540_960_24fps.mp4"), sourceUrl: V("6948555", "6948555-hd_720_1280_24fps.mp4"), posterImg: P("6948555", "pexels-photo-6948555.jpeg"), page: "https://www.pexels.com/video/6948555/", author: "George Milton" },
  { id: "skate", vibe: "hype", caption: "neon", words: ["send", "it", "no", "fear"], tag: "Hype reel", web: V("4824402", "4824402-sd_540_960_30fps.mp4"), sourceUrl: V("4824402", "4824402-hd_720_1280_30fps.mp4"), posterImg: P("4824402", "pexels-photo-4824402.jpeg"), page: "https://www.pexels.com/video/4824402/", author: "Artem Podrez" },
  { id: "coffee", vibe: "aesthetic", caption: "classic", words: ["little", "rituals", "matter"], tag: "Day in my life", web: V("6963730", "6963730-sd_540_960_24fps.mp4"), sourceUrl: V("6963730", "6963730-hd_720_1280_24fps.mp4"), posterImg: P("6963730", "ceramic-cup-ceramic-vase-interior-decor-interior-decoration-6963730.jpeg"), page: "https://www.pexels.com/video/6963730/", author: "Cup of Couple" },
  { id: "dance", vibe: "hype", caption: "bold", words: ["when", "the", "beat", "drops"], tag: "Party", web: V("9749710", "9749710-sd_540_960_25fps.mp4"), sourceUrl: V("9749710", "9749710-hd_720_1280_25fps.mp4"), posterImg: P("9749710", "pexels-photo-9749710.jpeg"), page: "https://www.pexels.com/video/9749710/", author: "Mikhail Nilov" },
  { id: "mountain", vibe: "cinematic", caption: "classic", words: ["we", "made", "it", "to", "the", "top"], tag: "Cinematic", web: V("28185282", "12321876_540_960_60fps.mp4"), sourceUrl: V("28185282", "12321878_720_1280_60fps.mp4"), posterImg: P("28185282", "pexels-photo-28185282.jpeg"), page: "https://www.pexels.com/video/28185282/", author: "Ravi Kant" },
  { id: "talk2", vibe: "vlog", caption: "karaoke", words: ["okay", "storytime", "this", "is", "wild"], tag: "Storytime", web: V("9032180", "9032180-sd_540_960_25fps.mp4"), sourceUrl: V("9032180", "9032180-hd_720_1280_25fps.mp4"), posterImg: P("9032180", "pexels-photo-9032180.jpeg"), page: "https://www.pexels.com/video/9032180/", author: "Alena Darmel" },
  { id: "cooking", vibe: "vlog", caption: "boxed", words: ["dinner", "in", "15", "minutes"], hook: "EASY DINNER", tag: "Food", web: V("37848044", "16055289_540_960_24fps.mp4"), sourceUrl: V("37848044", "16055304_720_1280_24fps.mp4"), posterImg: P("37848044", "art-of-cooking-asian-cooking-authentic-cooking-cooking-area-37848044.jpeg"), page: "https://www.pexels.com/video/37848044/", author: "Ardina Setiorini" },
  { id: "fashion", vibe: "aesthetic", caption: "minimal", words: ["outfit", "of", "the", "day"], tag: "Fashion", web: V("15396486", "15396486-sd_540_810_30fps.mp4"), sourceUrl: V("15396486", "15396486-hd_720_1080_30fps.mp4"), posterImg: P("15396486", "pexels-photo-15396486.jpeg"), page: "https://www.pexels.com/video/15396486/", author: "Carmen y Carmen" },
  { id: "fitness2", vibe: "fitness", caption: "neon", words: ["new", "PR", "lets", "go"], hook: "140 KG", tag: "Fitness", web: V("26540715", "11957016_540_960_30fps.mp4"), sourceUrl: V("26540715", "11957017_720_1280_30fps.mp4"), posterImg: P("26540715", "pexels-photo-26540715.jpeg"), page: "https://www.pexels.com/video/26540715/", author: "AbduAllah Essam Atia" },
  { id: "friends", vibe: "funny", caption: "boxed", words: ["she", "did", "NOT", "just", "say", "that"], tag: "Funny", web: V("9187875", "9187875-sd_540_960_25fps.mp4"), sourceUrl: V("9187875", "9187875-hd_720_1280_25fps.mp4"), posterImg: P("9187875", "adult-affection-afro-beach-9187875.jpeg"), page: "https://www.pexels.com/video/9187875/", author: "Darina Belonogova" },
  { id: "dog", vibe: "funny", caption: "bold", words: ["zoomies", "activated"], tag: "Pets", web: V("35290088", "14951317_360_640_30fps.mp4"), sourceUrl: V("35290088", "14951321_720_1280_30fps.mp4"), posterImg: P("35290088", "4k-video-active-dog-border-collie-border-collie-breed-35290088.jpeg"), page: "https://www.pexels.com/video/35290088/", author: "Michal Petráš" },
  { id: "makeup", vibe: "aesthetic", caption: "minimal", words: ["get", "ready", "with", "me"], tag: "GRWM", web: V("6668619", "6668619-sd_506_960_25fps.mp4"), sourceUrl: V("6668619", "6668619-hd_720_1366_25fps.mp4"), posterImg: P("6668619", "applying-asian-attractive-beauty-6668619.jpeg"), page: "https://www.pexels.com/video/6668619/", author: "cottonbro studio" },
  { id: "citynight", vibe: "cinematic", caption: "classic", words: ["the", "city", "never", "sleeps"], tag: "City", web: V("12282674", "12282674-sd_960_540_24fps.mp4"), sourceUrl: V("12282674", "12282674-hd_1280_720_24fps.mp4"), posterImg: P("12282674", "pexels-photo-12282674.jpeg"), page: "https://www.pexels.com/video/12282674/", author: "Vladyslav Huivyk" },
  { id: "car", vibe: "cinematic", caption: "classic", words: ["late", "night", "drives"], tag: "Night drive", web: V("3554563", "3554563-sd_640_360_30fps.mp4"), sourceUrl: V("3554563", "3554563-hd_1280_720_30fps.mp4"), posterImg: P("3554563", "free-video-3554563.jpg"), page: "https://www.pexels.com/video/3554563/", author: "Rholdan Ortiz" },
];

const rendered = local as Record<string, { src: string; poster: string; edited?: boolean }>;

export const CLIPS: ShowcaseClip[] = RAW.map(({ web, posterImg, ...c }) => {
  const r = rendered[c.id];
  return { ...c, src: r?.src ?? web, poster: r?.poster ?? posterImg, edited: Boolean(r?.edited) };
});

export const clip = (id: string): ShowcaseClip => CLIPS.find((c) => c.id === id) ?? CLIPS[0]!;

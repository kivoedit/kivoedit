import { existsSync } from "node:fs";
import path from "node:path";

/** Where the emoji images live on the worker (engine/emoji.ts plans them; this finds the files). */
export const emojiDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.EMOJI_DIR || "assets/emoji");
export const emojiFile = (id: string) => path.join(emojiDir(), `${id}.png`);
export const emojiAvailable = () => existsSync(emojiFile("fire"));

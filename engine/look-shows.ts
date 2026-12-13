import { cameraLocked, DESIGN_INFO, designBeats, isDesign, lookSays, type Design } from "./design";
import type { TimelineOp } from "./timeline-ops";
import { DESIGNS, type EDL, type Graphic } from "./types";

/**
 * What a designed look shows of an edit. The render draws a look's own graphics and captions in place of the edit's
 * (and Headline's camera stays locked on the head), so some changes to an edit don't show in the video at all.
 * KivoEdit's AI editor checks each edit against this before it tells the creator what it changed (engine/agent-tools.ts).
 */

/**
 * Everything the render takes from an edit under its look, as one string: the same string, the same video. It is the
 * edit as it is, with what the look draws (designBeats) in place of the graphics and captions the look draws itself,
 * and with no camera moves while the camera is locked to the head (render.ts does the same). Only fields the render never
 * reads (reports, logs, stored settings) are left out: every other field stays, so a change this doesn't know about
 * counts as one that shows.
 */
export function shownKey(edl: EDL): string {
  const { qc: _qc, sfxLog: _sfxLog, manual: _manual, planner: _planner, picks: _picks, strip: _strip, finish: _finish, ...rest } = edl;
  const look = lookOf(edl);
  if (!look) return JSON.stringify(rest);
  const handled = new Set<Graphic["type"]>(DESIGN_INFO[look].handles);
  return JSON.stringify({
    ...rest,
    shots: cameraLocked(edl) ? edl.shots.map((s) => ({ ...s, effect: "none" })) : edl.shots,
    // While the look shows every word itself (lookSays), the caption layer draws no captions (nor their highlighted
    // keywords) and none of the graphics the look draws.
    ...(lookSays(edl) ? { graphics: (edl.graphics ?? []).filter((g) => !handled.has(g.type)), captions: null, keywords: null } : {}),
    drawn: designBeats(edl, look),
  });
}

/**
 * Why the edit's look won't show this edit, known from what the edit is: null when it may show (shownKey decides). Some
 * edits change the edit only in ways the look doesn't draw, or draw differently from what they ask for (a hook in
 * Headline only moves its giant word).
 */
export function unseenBy(op: TimelineOp, edl: EDL): string | null {
  const look = lookOf(edl);
  if (!look) return null;
  const info = DESIGN_INFO[look];
  const name = info.label;
  switch (op.op) {
    case "set_finish":
      // engine/finish.ts plans B-roll, emojis and automatic zooms only for edits without a designed look.
      return `${name} draws its own motion graphics, so it has no B-roll cutaways, caption emojis or automatic zooms to turn on or off.`;
    case "set_shot":
      if (info.matte === "none" && (op.effect || op.framing !== undefined || op.fit || op.stabilize !== undefined || op.transition)) {
        return `${name} doesn't show the footage itself: it draws the whole picture over the voice, so camera moves, framing, fit, steadying and transitions don't show.`;
      }
      if (info.lock && op.effect) {
        return `${name} locks the camera on the speaker's head, so zooms, punch-ins, pans and shakes don't show. Camera moves show in ${andList(movingCameraLooks())}.`;
      }
      return null;
    case "set_captions":
      if (lookSays(edl) && (op.style || op.position || op.size !== undefined)) {
        return `${name} draws its own captions, in its own style and place, so caption style, size and position don't change them.`;
      }
      return null;
    case "add_text":
    case "edit_text": {
      const type = op.op === "add_text" ? op.type : (op.type ?? edl.graphics?.[op.text_index - 1]?.type);
      if (type === "progress") return `${name} doesn't draw a progress bar.`;
      // Headline with words said: its beats are the speech's phrases, and a graphic only picks a phrase's giant word.
      if (info.word && edl.words?.length && type && type !== "emphasis" && type !== "number") {
        return `${name} doesn't draw titles, labels, lists or calls to action: on every phrase it puts one word the speaker says up big. An emphasis (or a number) only picks which word goes giant.`;
      }
      return null;
    }
  }
  return null;
}

/** Why an edit that changes nothing the look shows (shownKey) was refused. */
export function unseenText(edl: EDL): string {
  const look = lookOf(edl);
  const name = look ? DESIGN_INFO[look].label : "this video";
  const word = look && DESIGN_INFO[look].word ? " An emphasis or a number changes a giant word only when that word is said inside the phrase and isn't its giant word already." : "";
  return `That changes nothing you'd see or hear in ${name}: the look draws the video the same with it as without it.${word}`;
}

/** The looks where shots' camera moves show: the camera isn't locked and the footage is on screen. */
function movingCameraLooks(): string[] {
  return DESIGNS.filter((d) => !DESIGN_INFO[d].lock && DESIGN_INFO[d].matte !== "none").map((d) => DESIGN_INFO[d].label);
}

function lookOf(edl: Pick<EDL, "design">): Design | null {
  return edl.design && isDesign(edl.design) ? edl.design : null;
}

function andList(xs: string[]): string {
  return xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

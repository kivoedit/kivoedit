# KivoEdit for AI agents (MCP)

KivoEdit's MCP server lets Claude, ChatGPT, Cursor, Codex or any MCP client make and change videos on a user's account.
It lives at `/api/mcp` (`app/api/mcp/route.ts`): Streamable HTTP, stateless JSON-RPC, protocol versions 2024-11-05 to
2025-11-25. An agent signs in with the user's API key from **Connections** (`Authorization: Bearer kv_sk_…`, or
`?key=` for clients that can't send headers). Every tool runs through `lib/actions.ts`, the same code the web app uses,
so plans, quotas, free changes and limits apply exactly as in the app.

The agent skill (`lib/skills/SKILL.md`) teaches an agent the workflow. `/api/skills/[tool]` serves it for Claude,
Claude Code, Cursor and Codex with the site's address and the current lists of templates, looks, styles and caption
styles filled in (`lib/skills.ts`).

## Tools

| Tool | Kind | What it does |
|---|---|---|
| `kivoedit_list_styles` | read | Styles, looks (with their captions), templates, caption styles and positions, formats, motion-graphics levels, the text graphics with their fields, shot motions and transitions |
| `kivoedit_list_skills` | read | The 9 styles, each with its own AI editing skill (`skills`: id, name, friend, description), and the built-in features every edit uses from `engine/skills/registry.ts` with their options (`features`) |
| `kivoedit_create_video` | write | A new video from 1–10 links, with the brief and options (template, look, style, length, format, captions, music, variations, mode, reference video) |
| `kivoedit_upload_files` | write | A project with one signed upload URL per local file |
| `kivoedit_start_video` | write | Starts the edit once the uploads are in |
| `kivoedit_get_video` | read | Status and progress, and while it works what it's doing (`step`) and the time left (`seconds_left`, learned from recent edits); when ready, the download link, versions and the quality check |
| `kivoedit_get_frames` | read | Up to 9 JPEG frames of a version (640 px on the long side) at given times or spread evenly, each with its shot, the graphics on screen and the caption words there |
| `kivoedit_get_transcript` | read | The edit's words in timeline seconds (numbered like `fix_caption`), lines, pauses of 0.5 s or more and filler words; or, with `source: true`, each clip's full transcript in its own seconds |
| `kivoedit_get_timeline` | read | The version's settings, numbered shots, graphics with their fields, captions, caption words, audio and finishing |
| `kivoedit_edit_timeline` | write | Exact operations rendered as one hand edit: no AI, free |
| `kivoedit_restyle` | write | Re-plans the edit with exact settings: look, style, length, motion graphics, caption style or language, music, colour grade, effects |
| `kivoedit_edit_video` | write | A change in plain words; the AI re-edits |
| `kivoedit_list_videos` | read | The user's videos, newest first, in pages |

`kivoedit_get_frames` and `kivoedit_get_transcript` take `version` (1 for v1…) to look at an earlier version.

## Timeline operations

`lib/timeline-ops.ts` turns operations into one `ManualEdit`, the same hand edit the timeline editor sends, which the
worker renders exactly as arranged. Shots, graphics and caption words are numbered from 1 as `kivoedit_get_timeline`
lists them; numbers and times refer to the timeline before the operations run, and operations apply in order.

| Operation | Fields |
|---|---|
| `cut_range` | `start`, `end` (timeline seconds) |
| `keep_ranges` | `ranges: [{start, end}]`, up to 50; everything else is cut |
| `tighten` | `max_pause` (0.15–2 s, default 0.3), `fillers` (default true), `shots` (optional) |
| `delete_shot`, `move_shot` | `shot`; `to` |
| `trim_shot` | `shot`, `start`, `end` (the clip's own seconds) |
| `split_shot` | `shot`, `at` (seconds into the shot) |
| `add_shot` | `clip` (a1…), `start`, `end` (the clip's own seconds), `after` (0 = first) |
| `set_shot` | `fit`, `stabilize`, `effect`, `transition`, `speed`, `ramp`, `sound`, `framing` |
| `set_captions` | `enabled`, `style`, `position`, `size` |
| `fix_caption` | `word`, `text` (`""` hides the word) |
| `add_text`, `edit_text`, `remove_text` | `type` (hook, callout, number, list, emphasis, cta, progress), `text`, `value`, `items`, `start`, `end`; `text_index` |
| `set_audio` | `music`, `music_volume`, `new_track`, `clip_volume`, `sfx` |
| `set_finish` | `broll`, `emojis`, `zooms` |
| `set_format` | `format` (9:16, 1:1, 16:9) |

How the time-based operations work:

- **Cuts by time** find the footage under each listed shot through its speed, speed ramp and intro hold
  (`engine/motion.ts`, `footageAt`), so they still land right after splits, trims and moves in the same request. A cut
  inside a shot splits it; the second piece opens on a hard cut. A piece of a ramped shot plays at its speed without the
  ramp. A piece shorter than 0.2 s is dropped (a flash frame reads as a glitch) and the reply's notes say how much went
  with it. Graphics stay on their footage (`engine/timeline.ts`, `followShots`). `kivoedit_get_timeline` gives each
  shot's `at` and `until` on the timeline next to its clip range.
- **Tighten** works on shots that play their own sound at a steady speed. Speech is every caption word except fillers
  (`engine/plan-rules.ts`, `isFillerWord`: um, uh, hmm and their equivalents in other languages; "like" is never cut).
  Every silence longer than `max_pause` keeps `max_pause / 2` next to the words on each side, so no pause is left longer
  than `max_pause`; a shot's start and end count, since two shots meeting on silence make one pause. Filler words are cut
  as well. A piece of speech too short to keep grows into the cut around it instead of vanishing. Shots without speech
  are left alone.
- **Graphics** are built-in templates with typed fields, never code: a `number` needs a `value`, a `list` needs items,
  the others need text, and a video holds up to 40. The render keeps them readable (`engine/graphics.ts`,
  `sanitizeGraphics`): the hook owns the opening, and only one graphic of a kind or one centre graphic (number, list,
  emphasis; on talking videos callouts too) shows at a time. The operations run the same rules on the result, so a
  graphic the agent placed that the render would leave out is refused with the reason and where it can go, instead of
  quietly missing from the video. A callout during the hook is moved to just after it, and the notes say so.

Errors come back as tool results with `isError: true` and a message that says what to fix: a shot or time that doesn't
exist, a graphic missing a field, a cut that would remove every shot.

## Restyle

`kivoedit_restyle` sends `ReviseInput.settings` (`lib/actions.ts`), the same settings as the editor's Style tab: only
the settings given become the options patch, so a setting left out never clears the current one. `color_grade` names a
grade (`auto` goes back to the style's own, `none` turns grading off) and `effects` switches template effects on or off
(speed ramps, beat flashes, beat shake, cinema bars, character intro, beat outline, clone trail). The worker re-plans the edit with them (`engine/pipeline.ts`); a new
look brings its own caption style and at least subtle graphics unless the request set them (`engine/plan-revise.ts`,
`withLook`), as asking for the look in words does. Like a plain-words change it uses one of the video's free changes,
then 1 video from the plan. Changes that keep the cut (format, captions on or off, a new track, cuts) are cheaper as
timeline operations.

## Timing

Tool descriptions, replies and the skill all say the same thing, measured on the server: a plain edit takes a few
minutes; a designed look often 5 to 15 minutes for a 30-second video, because the person is cut out of every frame and
the look is drawn behind them. Agents poll `kivoedit_get_video` about every 20 seconds, for up to about 20 minutes, and
while it works it says what it's doing and about how long is left (the same estimate the editor shows). A
timeline edit renders in a minute or two without a look, longer with one.

## Privacy and safety

- The API key is stored only as a SHA-256 hash and shown once. Requests are rate-limited per account (per IP for a
  request without a valid key).
- Frames are read with FFmpeg on our server from the user's own render: the local file, or a 15-minute signed link to
  storage, with FFmpeg allowed only that protocol. They go back only to the agent holding the key, like a download.
- Agents never send code: graphics are templates with typed fields, and every operation is checked by zod before it
  becomes an edit.

## Testing

- `npm run skills:check -- --only mcp.ops,mcp.frames`: the operations on a fixed timeline (tighten, ranges, format, new
  track, graphic fields) and real frames grabbed with FFmpeg. Both run in the full `npm run skills:check`.
- `npm run smoke:mcp` with a local web server, a worker and `VOLT_API_KEY`: a full edit through the server, then a
  change.

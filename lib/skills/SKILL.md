---
name: kivoedit-video-editor
description: Edit videos with KivoEdit — turn raw clips or links into a finished, captioned, beat-synced vertical video with motion graphics and designed looks, then refine it exactly (cut or keep time ranges, tighten pauses and filler words, graphics, captions, music, look) and check the frames before handing it over. Use when the user asks to edit, cut, caption, tighten, reframe or make a reel/short/TikTok from video files or links.
---

# KivoEdit video editor

KivoEdit is an AI video editor. You give it clips (uploads or links) and a plain-language brief; it watches the footage,
cuts it, adds word-by-word captions, motion graphics, music and an optional designed look, and renders an MP4. Then you
refine it: in plain words, by setting the look or style exactly, or with exact timeline edits. You can look at frames of
the result and read its transcript, so check your work before you hand it over.

## Setup (once)

KivoEdit is reached through its MCP server. If the `kivoedit_*` tools are not available, tell the user to:

1. Create an API key in KivoEdit → **Connections** (it starts with `kv_sk_`).
2. Add the server. Claude Code:
   `claude mcp add --transport http kivoedit https://YOUR-KIVOEDIT-DOMAIN/api/mcp --header "Authorization: Bearer kv_sk_..."`
   Codex / Cursor / other MCP clients: add an HTTP MCP server with URL `https://YOUR-KIVOEDIT-DOMAIN/api/mcp` and the
   same `Authorization: Bearer` header.

Never print, log or commit the API key.

## Tools

| Tool | Use it to |
|---|---|
| `kivoedit_list_styles` | See every style, look, template, caption style, format and graphic (with its fields) |
| `kivoedit_list_skills` | See the 9 styles, each with its own AI editing skill (pass one as `look`) |
| `kivoedit_create_video` | Start an edit from 1–10 links (direct .mp4/.mov, Google Drive or Dropbox share links) |
| `kivoedit_upload_files` | Start a project for local files; returns one upload URL per file |
| `kivoedit_start_video` | Start the edit after the uploads finished |
| `kivoedit_get_video` | Check progress; when ready it returns the download link and the quality check (black or frozen frames, loudness, size) |
| `kivoedit_get_frames` | Look at still frames of a version (images), each with its shot, the graphics on screen and the words said there |
| `kivoedit_get_transcript` | Read what is said, with times: the edit's words (pauses and fillers marked) or each clip's full transcript |
| `kivoedit_get_timeline` | Read the exact edit: its settings, numbered shots, graphics with their fields, captions and caption words |
| `kivoedit_edit_timeline` | Exact edits, free and rendered as asked: cut or keep ranges, tighten pauses, shots, captions, graphics, audio, format |
| `kivoedit_restyle` | Re-edit with exact settings: look, style, length, motion graphics, caption style or language, music, colour grade, effects |
| `kivoedit_edit_video` | Change a video in plain words (the AI re-edits) |
| `kivoedit_list_videos` | List the user's recent videos |

## Making a video

**Local files**

1. Get each file's exact size in bytes (`stat`, `wc -c`, `Get-Item`).
2. Call `kivoedit_upload_files` with `[{ name, size_bytes }]`.
3. For every returned upload, PUT the raw bytes to `upload_url` with the **exact** `Content-Type` it returned, e.g.
   `curl -X PUT -H "Content-Type: video/mp4" --data-binary @clip.mp4 "<upload_url>"`.
   The link only accepts the declared size and type and expires after 3 hours.
4. Call `kivoedit_start_video` with the `project_id` and the brief.

A voiceover alone (one `.mp3`, `.m4a`, `.wav`, `.aac`, `.ogg` or `.flac` file, and nothing else) is uploaded the same way
and made in the `archive` look: a story film with no one on screen. Any other look needs footage of someone.

**Links**: call `kivoedit_create_video` with `video_urls` and the brief. Files must be shared publicly ("anyone with the link").

**Waiting.** A plain edit usually takes a few minutes. A designed look takes longer: often 5 to 15 minutes for a
30-second video, because the person is cut out of every frame and the look is drawn behind them. Poll
`kivoedit_get_video` about every 20 seconds, for up to about 20 minutes; its status shows the current step and progress.
If it is still running after that, tell the user it's still editing and share the editor link. Don't start the same
edit again, and don't ask for a change while one is running (KivoEdit answers that it's still working).

**Check your work.** When `status` is `ready`, call `kivoedit_get_frames` (6 frames spread over the video, or the exact
times you care about: the opening, each graphic, the end) and look: text cut off or covering a face, a bad crop, a weak
first second, captions that are hard to read. Fix what you find with `kivoedit_edit_timeline`, check again, then give
the user the `download_url` (valid for a few hours) and offer a follow-up change. Mention anything the quality check
flagged.

## Writing the brief

Pass the user's intent in `prompt`, plus explicit options when they asked for something specific:

- `template`: a ready-made recipe that sets the pacing, effects, grade, captions and music feel:
{{TEMPLATES}}
- `look`: one of the 9 styles, each edited by KivoEdit's AI with a skill of its own. All but two are for someone talking
  to camera, cut out of the frame so the graphics sit behind them; Notebook puts the footage in cards on a page, and
  Archive makes a story film from a voiceover alone. Each brings its own captions, graphics and music feel unless you
  set them. Default `none`.
{{LOOKS}}
- `style`: the editing style, or `auto` to let KivoEdit pick from the footage: {{STYLES}}
- `length_seconds`: 5–180 (omit to let KivoEdit decide)
- `format`: `9:16` (Reels/TikTok/Shorts, default), `1:1`, `16:9`
- `caption_style`: {{CAPTION_STYLES}}
- `captions`: `false` to turn captions off; `caption_language` to translate them
- `motion_graphics`: `off`, `subtle` (default), `rich`
- `music`: `auto` (library track), `original` (keep clip audio), `none`
- `variations`: 1–5 different takes (each counts as a video on the user's plan)
- `mode`: `edit` (default: cut raw clips), `enhance` (already edited: keep the cut, add captions, zooms and graphics) or
  `shorts` (one long talking video into 2–5 Shorts, each a different moment)
- `reference_url`: a link to a video whose editing to copy (its rhythm, effects, captions and grade; never its footage)

`kivoedit_list_styles` always has the current lists. Good prompts are concrete: *"30s gym reel, hard cuts on the beat,
start with the deadlift, Impact captions"*, *"clean up this podcast clip, remove the ums, karaoke captions"*,
*"enhance: add Comic captions and a hook"*, *"talking reel about saving money, a number card for every stat"* with
`look: "pulse"`.

On a video of someone talking, KivoEdit's AI director makes the first edit in the look, with its skill, while the
user's plan includes it ({{DIRECTOR}}). After that, the edit is made without it and `kivoedit_get_video`'s reply says
so: pass that on to the user rather than starting the video again.

## Changing a video

Pick the most exact tool for the request:

- **Exact edits** (free, no AI): `kivoedit_get_timeline` (and `kivoedit_get_transcript` for times), then
  `kivoedit_edit_timeline` with `operations`. Best for "cut 12 to 15 seconds", "tighten the pauses", "remove the ums",
  "fix the word 'bolt' to 'KivoEdit'", "put a number card at 6 s", "square version", "different song".
- **Exact settings**: `kivoedit_restyle` with `look`, `style`, `length_seconds`, `motion_graphics`, `caption_style`,
  `caption_language`, `music`, `color_grade` or `effects` (e.g. `{ "letterbox": true, "flash": false }`). KivoEdit plans
  the edit again with them. Best for "make it the Velvet look", "cinematic style", "film grade with cinema bars",
  "make it 20 seconds".
- **Plain words**: `kivoedit_edit_video`, for anything else: "start with the beach shot", "more energy in the middle",
  "try a different take". The AI re-edits.

Restyles and plain-word changes use the video's free changes, then 1 video each from the user's plan; tell the user if
KivoEdit reports the plan limit. Each plain-word change that makes a new version also uses one of the plan's AI chat
changes ({{CHAT_CHANGES}}). When they're used, `kivoedit_edit_video` says so and when they come back: make the change
with `kivoedit_edit_timeline` or `kivoedit_restyle` instead, which still work, and tell the user. Timeline edits are
always free. Every change makes a new version and keeps the old
ones (`version` on `kivoedit_get_frames` / `kivoedit_get_transcript` looks at an earlier one).

### Timeline operations

Numbers (shots, graphics, caption words) and times refer to the timeline as `kivoedit_get_timeline` lists it, **before**
the operations run; operations apply in order. Times are seconds on that timeline, except where a clip's own seconds
are noted.

- **Time ranges** (`kivoedit_get_timeline` gives each shot's `at` and `until` on the timeline)
  - `{"op":"cut_range","start":12.4,"end":15}`: remove that part of the video. A piece of a shot left shorter than
    0.2 s goes too (a flash frame looks like a glitch); the reply says when that happened.
  - `{"op":"keep_ranges","ranges":[{"start":0,"end":9.5},{"start":14,"end":30}]}`: keep only those parts.
  - `{"op":"tighten","max_pause":0.3,"fillers":true}`: shorten every pause longer than `max_pause` seconds (0.15–2,
    default 0.3) down to `max_pause`, and cut filler words (um, uh) — in shots that play their own sound. Add
    `"shots":[2,3]` to limit it. Use the transcript's pauses and fillers to decide.
- **Shots**
  - `{"op":"delete_shot","shot":3}`, `{"op":"move_shot","shot":5,"to":1}`
  - `{"op":"trim_shot","shot":2,"start":4.1,"end":6}`: the clip's own seconds.
  - `{"op":"split_shot","shot":4,"at":1.2}`: seconds into the shot.
  - `{"op":"add_shot","clip":"a2","start":10,"end":13,"after":4}`: the clip's own seconds; `after: 0` puts it first.
    `kivoedit_get_transcript` with `source: true` shows what each clip says, to find the moment.
  - `{"op":"set_shot","shot":2,"effect":"punch_in","transition":"flash","speed":1.2,"framing":0.4}`; also `fit`
    (`crop` or `blur`, to show the whole frame), `stabilize`, `ramp` (speed ramp) and `sound` (the shot's own audio).
- **Graphics** (built-in templates with typed fields; `kivoedit_list_styles` lists them)
  - `{"op":"add_text","type":"hook","text":"3 things I wish I knew","start":0,"end":2.4}`
  - `{"op":"add_text","type":"number","value":"$5,000","text":"saved in a year","start":6,"end":8.5}`
  - `{"op":"add_text","type":"list","text":"What to pack","items":["Passport","Charger","Snacks"],"start":10,"end":14}`
  - also `callout`, `emphasis`, `cta` (text) and `progress` (a bar along the whole video)
  - Graphics have to stay readable: the hook owns the first seconds, and only one centre graphic (number, list or
    emphasis) or one of each kind shows at a time. A graphic that would collide is refused with where it can go.
  - `{"op":"edit_text","text_index":1,"text":"New hook","start":0.2}` (any field, `type` too),
    `{"op":"remove_text","text_index":2}`
- **Captions**: `{"op":"set_captions","style":"neon","position":"top","size":1.2}` (`enabled: false` turns them off),
  `{"op":"fix_caption","word":17,"text":"KivoEdit"}` (`""` hides the word).
- **Audio**: `{"op":"set_audio","music":false}`, `{"op":"set_audio","new_track":true}` (a different song),
  `music_volume` (0–1.5), `clip_volume` (0–2), `sfx` (on or off).
- **Finishing**: `{"op":"set_finish","broll":true,"emojis":true,"zooms":true}` (B-roll cutaways, 3D emojis on captions,
  zooms on key words).
- **Format**: `{"op":"set_format","format":"1:1"}` re-frames the same cut.

A timeline edit renders in a minute or two (longer with a designed look); poll `kivoedit_get_video` the same way, then
look at the frames again.

## Errors

- *Quota / plan limit*: tell the user and point them to KivoEdit → Plan & billing. Do not retry in a loop.
- *Still working on the last change*: wait for the running edit to finish (poll), then ask again.
- *Upload didn't finish*: re-PUT the file with the exact Content-Type, then start again.
- *Link import failed*: the link must be public; YouTube/TikTok links may be disabled — ask for the file instead.
- *An operation was refused*: the message says why (a shot or time that doesn't exist, a graphic missing a field);
  fix the operation and send it again.
- Only use footage the user owns or has permission to use.

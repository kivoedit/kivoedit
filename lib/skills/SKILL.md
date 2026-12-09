---
name: kivoedit-video-editor
description: Edit videos with KivoEdit — turn raw clips or links into a finished, captioned, beat-synced vertical video with motion graphics, or enhance an already-edited video with captions and zooms. Use when the user asks to edit, cut, caption, reframe or make a reel/short/TikTok from video files or links.
---

# KivoEdit video editor

KivoEdit is an AI video editor. You give it clips (uploads or links) and a plain-language brief; it watches the footage,
cuts it, adds word-by-word captions, motion graphics and music, and renders an MP4. You can then ask for changes.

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
| `kivoedit_list_styles` | See the editing styles, caption styles, formats and graphics levels |
| `kivoedit_list_skills` | See everything the editor does (cutting, captions, graphics, audio, visual, export checks) and which option controls it |
| `kivoedit_create_video` | Start an edit from 1–10 links (direct .mp4/.mov, Google Drive or Dropbox share links) |
| `kivoedit_upload_files` | Start a project for local files; returns one upload URL per file |
| `kivoedit_start_video` | Start the edit after the uploads finished |
| `kivoedit_get_video` | Check progress; when ready it returns the download link and the quality check (black or frozen frames, loudness, size) |
| `kivoedit_edit_video` | Change a finished video with a plain-language instruction (the AI re-edits) |
| `kivoedit_get_timeline` | Read the exact edit: numbered shots, text overlays, caption settings and caption words |
| `kivoedit_edit_timeline` | Exact hand edits: delete/move/trim/split/add shots, motion, transitions, captions, caption fixes, text, audio |
| `kivoedit_list_videos` | List the user's recent videos |

## Workflow

**Local files**

1. Get each file's exact size in bytes (`stat`, `wc -c`, `Get-Item`).
2. Call `kivoedit_upload_files` with `[{ name, size_bytes }]`.
3. For every returned upload, PUT the raw bytes to `upload_url` with the **exact** `Content-Type` it returned, e.g.
   `curl -X PUT -H "Content-Type: video/mp4" --data-binary @clip.mp4 "<upload_url>"`.
   The link only accepts the declared size and type and expires after 3 hours.
4. Call `kivoedit_start_video` with the `project_id` and the brief.

**Links**: call `kivoedit_create_video` with `video_urls` and the brief. Files must be shared publicly ("anyone with the link").

**Then** poll `kivoedit_get_video` every ~15 seconds (an edit usually takes about 2 minutes). When `status` is `ready`, give the
user the `download_url` (valid for a few hours) and offer a follow-up change.

## Writing the brief

Pass the user's intent in `prompt`, plus explicit options when they asked for something specific:

- `style`: `hype`, `aesthetic`, `cinematic`, `funny`, `vlog`, `fitness`, `talking` or `auto` (KivoEdit picks from the footage)
- `length_seconds`: 5–180 (omit to let KivoEdit decide)
- `format`: `9:16` (Reels/TikTok/Shorts, default), `1:1`, `16:9`
- `caption_style`: `bold`, `karaoke`, `minimal`, `boxed`, `neon`, `classic`, `impact`, `cinema`, `comic`, `bubble`, `marker`, `retro`
- `captions`: `false` to turn captions off
- `motion_graphics`: `off`, `subtle` (default), `rich`
- `music`: `auto` (library track), `original` (keep clip audio), `none`
- `variations`: 1–5 different takes (each counts as a video on the user's plan)
- `mode`: `edit` (default — cut raw clips) or `enhance` (the video is already edited: keep the cut, add captions, zooms and graphics)
- `look`: a designed look for someone talking to camera — they're cut out of the frame, so the graphics sit behind
  them. `depth` (giant words behind the head), `slam` (giant words slam in with a hit), `gold` (a gold word, karaoke
  captions), `halo` (a glowing ring, glass chips and cards), `studio` (a studio set, gold headings, glass cards),
  `explainer` (paper and grid, marker headings, sticky notes), `ribbon` (scrolling word ribbons, bold slabs), `collage`
  (paper cut-outs, ransom-note titles, stamps). Each brings its own captions, graphics and music feel unless you set them.

Good prompts are concrete: *"30s gym reel, hard cuts on the beat, start with the deadlift, Impact captions"*,
*"clean up this podcast clip, remove the ums, karaoke captions"*, *"enhance: add Comic captions and a hook"*,
*"talking reel about saving money, a number card for every stat"* with `look: "halo"`.

## Changes

Two ways to change a finished video:

- **Plain words** — `kivoedit_edit_video`: "make it 20 seconds", "more zooms", "new music", "start with the beach shot",
  "try a different take", "make it the Studio look", "switch to slam words", "no look". The AI re-edits the video. Each video includes a few free changes; after that a change
  counts as a new video. Tell the user if KivoEdit reports the plan limit.
- **Exact edits** — call `kivoedit_get_timeline`, then `kivoedit_edit_timeline` with `operations` that use its numbers:
  `{"op":"delete_shot","shot":3}`, `{"op":"move_shot","shot":5,"to":1}`, `{"op":"trim_shot","shot":2,"start":4.1,"end":6}`
  (source seconds), `{"op":"split_shot","shot":4,"at":1.2}`, `{"op":"set_shot","shot":2,"effect":"punch_in","transition":"flash"}`,
  `{"op":"add_shot","clip":"a2","start":10,"end":13,"after":4}`, `{"op":"set_captions","style":"neon","position":"top"}`,
  `{"op":"fix_caption","word":17,"text":"KivoEdit"}`, `{"op":"add_text","type":"hook","text":"…","start":0,"end":2.4}`,
  `{"op":"edit_text","text_index":1,"text":"…"}`, `{"op":"remove_text","text_index":2}`, `{"op":"set_audio","music":false}`, `{"op":"set_finish","broll":true,"emojis":true,"zooms":true}` (B-roll cutaways, 3D emojis on captions, zooms on key words).
  All numbers refer to the timeline as listed, before the operations run. Exact edits are rendered as asked (no AI),
  are free and usually take under a minute. Prefer them for precise requests ("cut the last shot", "fix the word
  'bolt' to 'KivoEdit'", "move the hook to 1 s").

## Errors

- *Quota / plan limit*: tell the user and point them to KivoEdit → Plan & billing. Do not retry in a loop.
- *Upload didn't finish*: re-PUT the file with the exact Content-Type, then start again.
- *Link import failed*: the link must be public; YouTube/TikTok links may be disabled — ask for the file instead.
- Only use footage the user owns or has permission to use.

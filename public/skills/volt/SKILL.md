---
name: volt-video-editor
description: Edit videos with Volt — turn raw clips or links into a finished, captioned, beat-synced vertical video with motion graphics, or enhance an already-edited video with captions and zooms. Use when the user asks to edit, cut, caption, reframe or make a reel/short/TikTok from video files or links.
---

# Volt video editor

Volt is an AI video editor. You give it clips (uploads or links) and a plain-language brief; it watches the footage,
cuts it, adds word-by-word captions, motion graphics and music, and renders an MP4. You can then ask for changes.

## Setup (once)

Volt is reached through its MCP server. If the `volt_*` tools are not available, tell the user to:

1. Create an API key in Volt → **Connections** (it starts with `volt_sk_`).
2. Add the server. Claude Code:
   `claude mcp add --transport http volt https://YOUR-VOLT-DOMAIN/api/mcp --header "Authorization: Bearer volt_sk_..."`
   Codex / Cursor / other MCP clients: add an HTTP MCP server with URL `https://YOUR-VOLT-DOMAIN/api/mcp` and the
   same `Authorization: Bearer` header.

Never print, log or commit the API key.

## Tools

| Tool | Use it to |
|---|---|
| `volt_list_styles` | See the editing styles, caption styles, formats and graphics levels |
| `volt_create_video` | Start an edit from 1–10 links (direct .mp4/.mov, Google Drive or Dropbox share links) |
| `volt_upload_files` | Start a project for local files; returns one upload URL per file |
| `volt_start_video` | Start the edit after the uploads finished |
| `volt_get_video` | Check progress; when ready it returns the download link |
| `volt_edit_video` | Change a finished video with a plain-language instruction |
| `volt_list_videos` | List the user's recent videos |

## Workflow

**Local files**

1. Get each file's exact size in bytes (`stat`, `wc -c`, `Get-Item`).
2. Call `volt_upload_files` with `[{ name, size_bytes }]`.
3. For every returned upload, PUT the raw bytes to `upload_url` with the **exact** `Content-Type` it returned, e.g.
   `curl -X PUT -H "Content-Type: video/mp4" --data-binary @clip.mp4 "<upload_url>"`.
   The link only accepts the declared size and type and expires after 3 hours.
4. Call `volt_start_video` with the `project_id` and the brief.

**Links**: call `volt_create_video` with `video_urls` and the brief. Files must be shared publicly ("anyone with the link").

**Then** poll `volt_get_video` every ~15 seconds (edits usually take 1–3 minutes). When `status` is `ready`, give the
user the `download_url` (valid for a few hours) and offer a follow-up change.

## Writing the brief

Pass the user's intent in `prompt`, plus explicit options when they asked for something specific:

- `style`: `hype`, `aesthetic`, `cinematic`, `funny`, `vlog`, `fitness`, `talking` or `auto` (Volt picks from the footage)
- `length_seconds`: 5–180 (omit to let Volt decide)
- `format`: `9:16` (Reels/TikTok/Shorts, default), `1:1`, `16:9`
- `caption_style`: `bold`, `karaoke`, `minimal`, `boxed`, `neon`, `classic`, `impact`, `cinema`, `comic`, `bubble`, `marker`, `retro`
- `captions`: `false` to turn captions off
- `motion_graphics`: `off`, `subtle` (default), `rich`
- `music`: `auto` (library track), `original` (keep clip audio), `none`
- `variations`: 1–5 different takes (each counts as a video on the user's plan)
- `mode`: `edit` (default — cut raw clips) or `enhance` (the video is already edited: keep the cut, add captions, zooms and graphics)

Good prompts are concrete: *"30s gym reel, hard cuts on the beat, start with the deadlift, Impact captions"*,
*"clean up this podcast clip, remove the ums, karaoke captions"*, *"enhance: add Comic captions and a hook"*.

## Changes

Use `volt_edit_video` with short instructions: "make it 20 seconds", "more zooms", "new music", "switch captions to
neon", "square format", "start with the beach shot", "try a different take". Each video includes a few free
changes; after that a change counts as a new video. Tell the user if Volt reports the plan limit.

## Errors

- *Quota / plan limit*: tell the user and point them to Volt → Plan & billing. Do not retry in a loop.
- *Upload didn't finish*: re-PUT the file with the exact Content-Type, then start again.
- *Link import failed*: the link must be public; YouTube/TikTok links may be disabled — ask for the file instead.
- Only use footage the user owns or has permission to use.

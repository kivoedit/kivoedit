# EditMax editing skills

What the EditMax engine can do, where each ability came from, and how new ones get added.
Reviewed 18 November 2026. Star counts, licences and dates are what the GitHub API returned that day.

**In one paragraph.** Nine open-source projects and two GitHub topics were reviewed for editing techniques. None of
them is linked into EditMax: one is AGPL, one has no licence, one needs a hosted VEED login, and most need a Python,
Electron or headless-Chrome runtime that our worker does not have. What they do well was studied and then written as
EditMax's own FFmpeg code. The result is 54 catalogued skills in 7 areas: 46 run in every edit today and 8 are
specified but not built. `npm run skills:check` proves the live ones on any machine.

## How to check it

```bash
npm run skills:check
```

Offline and free: no API key is used and nothing is uploaded. It validates the registry, asks the installed FFmpeg
whether it has every filter and encoder the live skills need, feeds the quality check known-bad files (black, frozen,
silent, clipped, wrong size) and runs one complete edit with no AI. Add `-- --live` to also transcribe one generated
clip through Groq Whisper.

## 1. Repositories reviewed

Public does not mean reusable. Each repository was judged on what it really does, its licence, how alive it is, what
it would drag into our stack and what could go wrong.

| Repository | What it really is | Stack and install | Licence | Activity | Verdict for EditMax |
|---|---|---|---|---|---|
| [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) (7.7k stars) | 42 FFmpeg command-line tools with a machine-readable contract, an MCP server, capability detection (`doctor`) and output verification | Python 3.10+ standard library, FFmpeg 6.1+, Node only for the installer | MIT | Created Sep 2026, pushed 16 Nov 2026, CI on three OSes, fuzzing | **Best source of technique.** Licence allows reuse, but it is a Python CLI and we are a TypeScript service. We took the ideas: probe first, capability detection where "unknown is not missing", verify the written file, one delivery table, keep originals |
| [WyattBlue/auto-editor](https://github.com/WyattBlue/auto-editor) (6.0k stars) | A mature command-line tool that removes silence and motionless parts by audio level or motion | Single Nim binary | Unlicense (public domain) | Since 2020, pushed 16 Nov 2026, 0 open issues | Could be shelled out to, but our planner already cuts from word timestamps, which is more precise. Took: a margin of sound around speech, and motion as a second "nothing is happening" signal |
| [veedstudio/open-edit](https://github.com/veedstudio/open-edit) (1.8k stars) | An agent-driven pipeline: transcribe, captions, motion graphics as HTML, review, reframe | TypeScript CLI, FFmpeg, WhisperX, headless Chrome, MediaPipe (Python 3.12) | Apache-2.0 | Created Jul 2026, pushed 11 Nov 2026 | **Not usable as a dependency:** several commands need a VEED login and call VEED or fal. Took: delivery review (blank first frame matters because apps use it as the cover; dead tail after the last sound) and caption cue rules |
| [0xsline/OpenChatCut](https://github.com/0xsline/OpenChatCut) (3.2k stars) | A local desktop editor with a multi-track timeline, a built-in agent and MCP | Electron 43, React 19, Remotion, FFmpeg | **AGPL-3.0** | Created Jul 2026, pushed 12 Nov 2026 | **Do not copy or link.** AGPL would force EditMax's own source open if any of it ran in our service. Ideas only: one tool layer shared by the built-in agent and outside agents (we already do this in `lib/actions.ts`), edits applied as real timeline changes |
| [FireRedTeam/FireRed-OpenStoryline](https://github.com/FireRedTeam/FireRed-OpenStoryline) (3.7k stars) | An agent that searches media, writes a script, picks music and voice, and edits by conversation | Python 3.11, LangChain, MCP, model downloads, Docker | Apache-2.0 | Created Feb 2026, last push 31 Jul 2026 (quiet for 3.5 months) | Heavy and slowing down. Took: a speech rough cut that drops fillers and repeats, music chosen by mood with beat-synced cuts, a saved style as a reusable skill (our seven styles) |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) (85.9k stars) | Video written as HTML with data attributes, rendered frame by frame | TypeScript, headless Chrome (Puppeteer), FFmpeg, GSAP and others | Apache-2.0 | Created Mar 2026, pushed 17 Nov 2026, very active | **The one worth adopting later**, for designer-made motion templates. Not now: it needs Chrome in the worker and roughly doubles render time and memory. Logged as `motion.html-templates` (planned) |
| [remotion-dev/skills](https://github.com/remotion-dev/skills) (7.4k stars) | Instruction files that teach coding agents to write Remotion (React) videos | Remotion, React, a bundler, headless Chrome | None on the skills repo; Remotion itself is source-available and needs a paid licence for companies above three people | Pushed 16 Nov 2026 | **Ruled out on licence and weight.** HyperFrames covers the same need under Apache-2.0 |
| [zaddy99999/video-editing-skills](https://github.com/zaddy99999/video-editing-skills) (0 stars) | Eight agent skills with Node scripts: auto-cut, hook overlay, captions, audio polish, loops, render QC, YouTube publish | Node 18+, FFmpeg, sharp, faster-whisper (Python) | MIT | Three weeks old, one author, no users | Too new to depend on. Its render QC (size, frame rate, length, loudness, true peak, black and frozen frames) and hard rules (never cut inside a word, short fades at every cut, captions last) are sound and we built our own |
| [prathameshp107/video-editing](https://github.com/prathameshp107/video-editing) (1 star) | A folder of 16 agent skills and project templates for local editing | Python 3.10+, Pillow, FFmpeg | **No licence** | One push, Oct 2026 | **Cannot be reused at all:** no licence means all rights reserved. Nothing taken beyond the general idea of a brief and a shot log |

### Also found through the topics

From [topic: video-editing](https://github.com/topics/video-editing) and [topic: agent-skills](https://github.com/topics/agent-skills), sorted by stars:

| Project | Licence | Why it matters |
|---|---|---|
| Zulko/moviepy | MIT | The standard Python editing library. Useful reference for effects; we stay on FFmpeg directly |
| nadermx/backgroundremover | MIT | Background removal with U²-Net. A candidate for `visual.background-removal` once the model licence and GPU cost are cleared |
| nexu-io/openmotion | Apache-2.0 | Turns a reference video into editable motion graphics. Worth a look next to HyperFrames |
| krillinai/OpenCreator | Apache-2.0 | Translation and dubbing in 120+ languages. Reference for `captions.translation` |
| browser-use/video-use | MIT | The agent reads a transcript and JSON instead of watching video, which is how our planner already works |
| mifi/editly | MIT | Declarative JSON edit specs, the same idea as our edit decision list |
| SYSTRAN/faster-whisper | MIT | Local word timestamps. A fallback if we ever need transcription without Groq |
| anthropics/skills | Per skill | The `SKILL.md` layout our agent skill files follow |
| jub0t/Concat, storytold/filmcraft | AGPL-3.0, Apache-2.0 | Full desktop editors. Not relevant to a hosted auto-editor |

### Rules for anything from outside

1. Read the licence file, not the badge. No licence means no use. AGPL and GPL never enter the service.
2. Prefer the technique over the dependency. A filter recipe we own is cheaper than a runtime we have to patch.
3. Nothing from a reviewed repository is executed on our servers, and no install script from one has been run.
4. A new runtime (Python, Chrome, a model) needs a security review and a cost estimate before it reaches the worker.
5. A README is a claim, not evidence. Every skill here is proven by a test in `scripts/skills-check.ts`.

## 2. The catalogue

Live skills run in every edit. Planned skills are specified so the work is ready, and are never shown to users or
agents (`editmax_list_skills` returns live skills only).

### 1. Intelligent cutting

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `cutting.silence-removal` Silence removal | Live | Finds where nobody is speaking and nothing is happening, and leaves those parts out of the edit. | On our worker | `options.keepCut` |
| `cutting.dead-space` Dead-space removal | Live | Scores every moment of the footage and drops the ones that are shaky, dark, repetitive or empty. | Worker + AI provider | `options.exclude` |
| `cutting.scene-detection` Scene detection | Live | Detects hard cuts and changes of scene inside a clip so a shot never straddles two scenes. | Worker + AI provider | automatic |
| `cutting.smart-split` Smart clip splitting | Live | Splits long takes into shots of the right length for the chosen style and places the cut points on the beat. | On our worker | `options.vibe`, `options.length` |
| `cutting.speech-aware` Speech-aware cutting | Live | Cuts only between words and sentences, so nobody is cut off mid-word. | Worker + AI provider | automatic |
| `cutting.pause-removal` Pause and filler removal | Live | Tightens talking videos: long pauses, false starts and filler gaps between words are closed up as jump cuts. | Worker + AI provider | `options.vibe` |
| `cutting.highlights` Highlight extraction | Live | Picks the strongest moments across all the clips to fill the target length. | Worker + AI provider | `options.length`, `options.seed` |
| `cutting.hook-pick` Hook identification | Live | Chooses the opening moment and writes the on-screen hook for the first seconds. | Worker + AI provider | `options.note`, `options.hookStyle` |

### 2. Captions and subtitles

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `captions.transcription` Automatic transcription | Live | Turns speech into text with Whisper large-v3-turbo. | Worker + AI provider | automatic |
| `captions.word-timestamps` Word-level timestamps | Live | Every caption word carries its own timing, remapped onto the finished edit after cuts and speed changes. | On our worker | `options.captionEdits` |
| `captions.animated` Animated captions | Live | Captions pop, slide or build word by word, drawn by libass at render time. | On our worker | `options.captions.enabled`, `options.captions.size` |
| `captions.active-word` Active-word highlighting | Live | The word being spoken lights up in the accent colour while the rest of the line stays put. | On our worker | `options.captions.style` |
| `captions.styles` Caption styles | Live | Twelve built-in looks, from clean to boxed to neon, each with its own font and motion. | On our worker | `options.captions.style` |
| `captions.positioning` Subtitle positioning | Live | Captions sit at the bottom, middle or top, inside the area that phone apps don't cover. | On our worker | `options.captions.position` |
| `captions.sync` Subtitle synchronisation | Live | Captions follow the cut: when a shot is trimmed, moved or sped up, its words move with it. | On our worker | automatic |
| `captions.translation` Multilingual subtitles | Planned | Translate captions into other languages and render scripts beyond Latin with matching fonts. | Worker + AI provider | `options.captions.language` |

### 3. Motion graphics

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `motion.titles` Animated titles | Live | Opening titles in five drawn styles: box, poster, cinema, marker and comic. | On our worker | `options.hookStyle`, `options.graphics` |
| `motion.callouts` Lower thirds and callouts | Live | Short labels that name what is on screen, placed clear of faces in talking videos. | On our worker | `options.graphics` |
| `motion.text-animation` Text animations | Live | Numbers count up, lists build line by line and key words get emphasis as they are said. | Worker + AI provider | `options.graphics` |
| `motion.transitions` Transitions | Live | Cut, flash, dip, zoom and whip, chosen per style and never more than the style allows. | On our worker | `options.animation` |
| `motion.overlays` Dynamic overlays | Live | A progress bar, the watermark on free videos, and sound effects that land with each graphic. | On our worker | `options.watermark`, `options.sfx` |
| `motion.intro-outro` Intro and outro | Live | A hook card to open and a call to action to close, in the style's own look. | On our worker | `options.note` |
| `motion.html-templates` Motion templates | Planned | Designer-made templates (HTML and CSS) rendered to transparent video and laid over the edit. | Not cleared | automatic |

### 4. Audio editing

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `audio.loudness` Loudness normalisation | Live | Every export lands at the level social apps play at: −14 LUFS with peaks under −2 dBTP. | On our worker | automatic |
| `audio.noise-reduction` Noise reduction | Live | Removes rumble and steady background noise from talking videos. | On our worker | `options.vibe` |
| `audio.silence-detection` Silence detection | Live | Maps the silent and audible ranges of every clip, and checks the finished file for a silent ending. | On our worker | automatic |
| `audio.ducking` Audio ducking | Live | Music drops automatically under speech and comes back in the gaps. | On our worker | `options.music` |
| `audio.voice-enhancement` Voice enhancement | Live | Evens out the level of a voice and adds a little presence, the way a podcast editor would. | On our worker | automatic |
| `audio.music-sync` Music synchronisation | Live | Picks a track that matches the mood, starts it on a strong bar and lands the cuts on its beats. | On our worker | `options.music`, `options.musicSeed` |
| `audio.joins` Click-free joins and fades | Live | Every cut gets a few milliseconds of fade so there are no clicks, and the music fades out at the end. | On our worker | automatic |
| `audio.sync` Audio synchronisation | Planned | Line up a separate microphone recording, or a second camera, with the main clip by its sound. | On our worker | automatic |

### 5. Visual enhancement

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `visual.color-grade` Colour grading | Live | Each style has its own look: brightness, contrast, saturation and tone are set together, with captions kept pure white on top. | On our worker | `options.colorGrade`, `options.vibe` |
| `visual.hdr` HDR to SDR | Live | iPhone and other HDR footage is tone-mapped so it doesn't look washed out next to normal clips. | On our worker | automatic |
| `visual.reframe` Smart reframing | Live | Crops to 9:16, 1:1 or 16:9 around the subject instead of the centre of the frame. | Worker + AI provider | `options.aspect` |
| `visual.camera-moves` Camera moves | Live | Slow zooms, punch-ins, pans and a controlled shake add movement to still shots. | On our worker | `options.animation` |
| `visual.upscale` Sharp upscaling | Live | Small or cropped footage is scaled with Lanczos and lightly sharpened so it holds up at 1080p. | On our worker | `options.resolution` |
| `visual.lut` LUT support | Planned | Apply a .cube colour look-up table, for creators who grade with their own LUTs. | On our worker | automatic |
| `visual.stabilize` Video stabilisation | Planned | Two-pass stabilisation for handheld footage, where the FFmpeg build includes vid.stab. | On our worker | automatic |
| `visual.background-removal` Background removal | Planned | Cut a person out of their background. | Not cleared | automatic |
| `visual.face-aware` Face-aware positioning | Planned | Detect faces per shot so captions and graphics never cover one. | Not cleared | automatic |
| `visual.blur-fill` Blurred background fill | Planned | Fit a wide clip into a tall frame over a blurred copy of itself instead of cropping. | On our worker | automatic |

### 6. Short-form intelligence

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `shortform.hooks` Hook structures | Live | Opens on the strongest moment with a short written hook, sized for the first three seconds. | Worker + AI provider | `options.note` |
| `shortform.talking-clips` Conversational clip extraction | Live | For talking videos, picks the sentences that make one complete point and keeps them in order. | Worker + AI provider | `options.length` |
| `shortform.pacing` Storytelling and pacing | Live | Seven styles set how fast the cuts come, how much moves and how the music sits. | On our worker | `options.vibe`, `options.autoVibe` |
| `shortform.aspect` Aspect-ratio conversion | Live | One edit, three shapes: vertical, square and wide. | On our worker | `options.aspect` |
| `shortform.platform-fit` Social-media formatting | Live | Tells you which platforms the finished file can be posted to as it is. | On our worker | automatic |
| `shortform.chat-edits` Edits in plain words | Live | Ask for a change in a sentence, or tap a suggestion such as shorter, more movement or new music. | Worker + AI provider | automatic |

### 7. Export and quality control

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `export.encode` Codec selection | Live | H.264 video and AAC audio in an MP4 that starts playing while it loads: the format every platform accepts. | On our worker | automatic |
| `export.resolution` Resolution and frame rate | Live | Exports at 720p or 1080p with a constant frame rate, whatever the source clips were. | On our worker | `options.resolution` |
| `export.black-frames` Black-frame detection | Live | Flags a black opening frame (apps use it as the cover) and any long stretch of black. | On our worker | automatic |
| `export.frozen-frames` Frozen-frame detection | Live | Flags a picture that holds still for three seconds or more. | On our worker | automatic |
| `export.audio-validation` Audio validation | Live | Measures loudness and true peak of the file that was actually written, and warns about silence or clipping. | On our worker | automatic |
| `export.render-validation` Render validation | Live | Confirms the file has the streams, size, frame rate and length the edit asked for. | On our worker | automatic |
| `export.verification` Final output verification | Live | Every version carries its quality report, shown in the editor and returned to AI agents with the download link. | On our worker | automatic |

## 3. How skills are built in

Skills are not plugins loaded at runtime. Each one is a manifest that points at engine code, so the list of what
EditMax can do is always the list of what the code does.

```
engine/skills/types.ts      the manifest shape
engine/skills/registry.ts   one manifest per skill (the single source for docs, MCP and tests)
engine/skills/doctor.ts     asks the installed FFmpeg which skills it can run
engine/qc.ts                export quality control (new)
engine/platforms.ts         where a finished file can be posted (new)
scripts/skills-check.ts     the validation run
```

Every manifest carries:

| Field | Meaning |
|---|---|
| `id` | Stable identifier, `<category>.<name>` |
| `name`, `description` | Plain words, shown to agents by `editmax_list_skills` |
| `category` | One of the seven areas above |
| `version` | Bumped when the skill's output changes |
| `status` | `live` or `planned` |
| `entry` | The code that implements it, as `file#export`; the check fails if it is missing |
| `sources` | Repositories studied, their licence, and exactly what idea was taken |
| `license` | Licence of the code that ships (ours) |
| `dependencies` | FFmpeg filters and encoders, outside services, bundled assets |
| `input`, `output` | What goes in and what comes out |
| `config` | The option that controls it and what the values mean |
| `compatibility` | FFmpeg version, platforms, and how it degrades without a service |
| `security` | `local` (never leaves the worker), `model` (audio or a small proxy goes to a contracted AI provider) or `blocked` (not cleared) |
| `tests` | Test ids in `scripts/skills-check.ts` that prove it |

### Where a skill shows up

- **Every render.** The pipeline (`engine/pipeline.ts`) calls the live skills in order: ingest, analyse, transcribe,
  plan, render, then the quality check.
- **The editor.** A finished version shows a "Quality checked" chip, or the number of things to look at, with the full
  list and the platforms the file is ready for.
- **The chat.** If the check finds something, the assistant says so in the same message as "Your edit is ready".
- **AI agents (MCP).** `editmax_list_skills` lists the live skills and their options. `editmax_get_video` returns the
  quality result with the download link.

### Adding a skill

1. Write it in `engine/` as plain TypeScript around FFmpeg. No new runtime without a review.
2. Add a manifest to `engine/skills/registry.ts` with `status: "live"`, its real dependencies and security class.
3. Add or reuse a test in `scripts/skills-check.ts` and list its id under `tests`.
4. Run `npm run skills:check`. It fails if the entry point is missing, a filter is absent or the test fails.

### What the quality check looks at

One FFmpeg pass over the finished file (about a second for a 30-second video), plus ffprobe:

| Check | Passes when | Otherwise |
|---|---|---|
| Video format | H.264, yuv420p | Warning: may not play everywhere |
| Audio track | Present | Fail |
| Size | Matches the edit | Fail |
| Frame rate | Matches the edit | Warning |
| Length | Within 0.3 s of the edit | Warning up to 1 s, then fail |
| Black frames | None | Warning for a black opening frame or a second of black; fail if the whole video is black |
| Frozen frames | No hold of 3 s or more | Warning |
| Sound | Audible | Warning if silent throughout |
| Loudness | Within 2 LU of −14 LUFS | Warning |
| Peaks | True peak at or under −0.5 dBFS | Warning: may clip after upload |
| Ending | Sound runs to the end | Warning if the last 2 s are silent |
| Streaming | Index at the front of the file | Warning |

A warning or failure never blocks the download. It is information for the person about to post the video.

## 4. Not built yet, and why

| Skill | What is in the way |
|---|---|
| `captions.translation` Multilingual subtitles | Needs a translation step and fonts for non-Latin scripts |
| `motion.html-templates` Motion templates | Needs headless Chrome in the worker; decide after measuring render cost |
| `audio.sync` Audio synchronisation | Only matters once multi-camera or separate-microphone projects are supported |
| `visual.lut` LUT support | Small; needs an upload path for `.cube` files and a safe parser |
| `visual.stabilize` Stabilisation | The production FFmpeg must include vid.stab; adds a second pass per shot |
| `visual.background-removal` | Needs a segmentation model: licence, GPU cost and privacy review first |
| `visual.face-aware` Face-aware positioning | Needs a face-detection model: same review |
| `visual.blur-fill` Blurred background fill | Small; needs a "fit, don't crop" option in the editor |

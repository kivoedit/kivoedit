# KivoEdit engine features

What the KivoEdit engine can do, where each ability came from, and how new ones get added.

**Words.** To a customer or an AI agent, KivoEdit's *skills* are its 9 styles (Headline, Chrome, Gilded, Pulse, Glass,
Velvet, Notebook, Poster and Archive), each edited by the director with a skill file of its own
(`engine/editor-skills/<style>.md`). What this page lists are the engine's built-in features, the things every edit
does anyway (cutting pauses, captions, sound levels and the rest). The code still keeps them under `engine/skills/`
and checks them with `npm run skills:check`; `kivoedit_list_skills` returns the 9 styles as `skills` and these as
`features`.
Reviewed 18 November 2026; sound design, B-roll, zooms, emojis and key words added 28 November 2026 (sources and APIs in docs/APIS.md); Edit like this video added 4 December 2026. Star counts, licences and dates are what the GitHub API returned that day.

**In one paragraph.** Nine open-source projects and two GitHub topics were reviewed for editing techniques. None of
them is linked into KivoEdit: one is AGPL, one has no licence, one needs a hosted VEED login, and most need a Python,
Electron or headless-Chrome runtime that our worker does not have. What they do well was studied and then written as
KivoEdit's own FFmpeg code. The result is 52 skills in 7 areas, all running in every edit today; six ideas
that would not help creators yet were left out on purpose (section 4). `npm run skills:check` proves the live ones on any machine.

## How to check it

```bash
npm run skills:check
```

Offline and free: no API key is used and nothing is uploaded. It validates the registry, asks the installed FFmpeg
whether it has every filter and encoder the live skills need, feeds the quality check known-bad files (black, frozen,
silent, clipped, wrong size), reads the style of generated reference videos whose cuts, flashes, bars, ramps and
shakes are known, and runs one complete edit with no AI. Add `-- --live` to also transcribe one generated
clip through Groq Whisper.

## 1. Repositories reviewed

Public does not mean reusable. Each repository was judged on what it really does, its licence, how alive it is, what
it would drag into our stack and what could go wrong.

| Repository | What it really is | Stack and install | Licence | Activity | Verdict for KivoEdit |
|---|---|---|---|---|---|
| [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) (7.7k stars) | 42 FFmpeg command-line tools with a machine-readable contract, an MCP server, capability detection (`doctor`) and output verification | Python 3.10+ standard library, FFmpeg 6.1+, Node only for the installer | MIT | Created Sep 2026, pushed 16 Nov 2026, CI on three OSes, fuzzing | **Best source of technique.** Licence allows reuse, but it is a Python CLI and we are a TypeScript service. We took the ideas: probe first, capability detection where "unknown is not missing", verify the written file, one delivery table, keep originals |
| [WyattBlue/auto-editor](https://github.com/WyattBlue/auto-editor) (6.0k stars) | A mature command-line tool that removes silence and motionless parts by audio level or motion | Single Nim binary | Unlicense (public domain) | Since 2020, pushed 16 Nov 2026, 0 open issues | Could be shelled out to, but our planner already cuts from word timestamps, which is more precise. Took: a margin of sound around speech, and motion as a second "nothing is happening" signal |
| [veedstudio/open-edit](https://github.com/veedstudio/open-edit) (1.8k stars) | An agent-driven pipeline: transcribe, captions, motion graphics as HTML, review, reframe | TypeScript CLI, FFmpeg, WhisperX, headless Chrome, MediaPipe (Python 3.12) | Apache-2.0 | Created Jul 2026, pushed 11 Nov 2026 | **Not usable as a dependency:** several commands need a VEED login and call VEED or fal. Took: delivery review (blank first frame matters because apps use it as the cover; dead tail after the last sound) and caption cue rules |
| [0xsline/OpenChatCut](https://github.com/0xsline/OpenChatCut) (3.2k stars) | A local desktop editor with a multi-track timeline, a built-in agent and MCP | Electron 43, React 19, Remotion, FFmpeg | **AGPL-3.0** | Created Jul 2026, pushed 12 Nov 2026 | **Do not copy or link.** AGPL would force KivoEdit's own source open if any of it ran in our service. Ideas only: one tool layer shared by the built-in agent and outside agents (we already do this in `lib/actions.ts`), edits applied as real timeline changes |
| [FireRedTeam/FireRed-OpenStoryline](https://github.com/FireRedTeam/FireRed-OpenStoryline) (3.7k stars) | An agent that searches media, writes a script, picks music and voice, and edits by conversation | Python 3.11, LangChain, MCP, model downloads, Docker | Apache-2.0 | Created Feb 2026, last push 31 Jul 2026 (quiet for 3.5 months) | Heavy and slowing down. Took: a speech rough cut that drops fillers and repeats, music chosen by mood with beat-synced cuts, a saved style as a reusable skill (our seven styles) |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) (85.9k stars) | Video written as HTML with data attributes, rendered frame by frame | TypeScript, headless Chrome (Puppeteer), FFmpeg, GSAP and others | Apache-2.0 | Created Mar 2026, pushed 17 Nov 2026, very active | Its approach (motion graphics as HTML, captured frame by frame in headless Chrome) is now how `motion.designed-looks` draws, with KivoEdit's own renderer and templates. To keep render time down, a layer is drawn only as much as it changes (loops and stills are repeated by FFmpeg) |
| [remotion-dev/skills](https://github.com/remotion-dev/skills) (7.4k stars) | Instruction files that teach coding agents to write Remotion (React) videos | Remotion, React, a bundler, headless Chrome | None on the skills repo; Remotion itself is source-available and needs a paid licence for companies above three people | Pushed 16 Nov 2026 | **Not used as a dependency** (the skills repo has no licence). Remotion itself was used for two days (9 to 11 December 2026) and taken out: the looks and motion graphics are drawn by our own Chrome layer (`engine/html-layer.ts`), with no licence fee ([APIS.md](APIS.md#looked-at-and-turned-down)) |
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

Every skill below runs in real edits today and is proven by `npm run skills:check`. Ideas we decided not to build
are listed in section 4 with the reason, so nobody re-adds them by accident (`kivoedit_list_skills` returns live
features only, under `features`).

### 1. Intelligent cutting

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `cutting.silence-removal` Silence removal | Live | Maps the silent and audible ranges of every clip, leaves the parts where nobody is speaking and nothing is happening out of the edit, and checks the finished file for a silent ending. Hesitations (um, euh, ähm, उम्म, えー and the ones the planner hears) are cut in any language. | On our worker | `options.keepCut` |
| `cutting.dead-space` Scene detection and dead-space removal | Live | Detects hard cuts and changes of scene so a shot never straddles two scenes, scores every moment of the footage, and drops the ones that are dark, blurred by fast motion or empty. FFmpeg measurements only. | On our worker | `options.exclude` |
| `cutting.smart-split` Smart clip splitting | Live | Splits long takes into shots of the right length for the chosen style and places the cut points on the beat. | On our worker | `options.vibe`, `options.length` |
| `cutting.speech-aware` Speech-aware cutting | Live | Cuts only between words and sentences, so nobody is cut off mid-word. | Worker + AI provider | automatic |
| `cutting.pause-removal` Pause and filler removal | Live | Tightens talking videos: long pauses, false starts and filler gaps between words are closed up as jump cuts. | Worker + AI provider | `options.vibe` |
| `cutting.highlights` Highlight extraction | Live | Picks the strongest moments across all the clips to fill the target length. | Worker + AI provider | `options.length`, `options.seed` |
| `cutting.hook-pick` Hook identification | Live | Opens on the strongest moment and writes a short on-screen hook that matches what is on screen, sized for the first three seconds. The format's style brief guides the plan but is never copied onto the screen. | Worker + AI provider | `options.note`, `options.brief`, `options.hookStyle` |
| `cutting.shot-flow` Shot flow | Live | Every cut shows something new: no stutter cuts that slice one take into back-to-back pieces, neighbouring shots from different clips on montages, no shot holding the screen too long, a framing change on any jump left inside one take, and the planned closing shot kept long enough to land. Labels follow the footage they name. | On our worker | `options.vibe` |

### 2. Captions and subtitles

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `captions.transcription` Automatic transcription | Live | Turns speech into text with Whisper large-v3-turbo. | Worker + AI provider | automatic |
| `captions.word-timestamps` Word-level timestamps | Live | Every caption word carries its own timing and follows the cut: when a shot is trimmed, moved or sped up, its words are remapped onto the finished edit with it. | On our worker | `options.captionEdits` |
| `captions.animated` Animated captions | Live | Captions pop, slide or build word by word, drawn by libass at render time, and the word being spoken lights up in the accent colour while the rest of the line stays put. | On our worker | `options.captions.enabled`, `options.captions.size`, `options.captions.style` |
| `captions.styles` Caption styles | Live | Twelve built-in looks, from clean to boxed to neon, each with its own font and motion. | On our worker | `options.captions.style` |
| `captions.translate` Translated captions | Live | Captions in English, Spanish, Portuguese, French, German, Italian, Indonesian or Hindi: each sentence translated whole, then timed to the speech (needs `ANTHROPIC_API_KEY` or `GROQ_API_KEY`). Ask in the composer or in chat ("captions in Spanish"). | Worker + AI provider (caption text only) | `options.captions.language` |
| `captions.positioning` Subtitle positioning | Live | Captions sit at the bottom, middle or top, inside the area that phone apps don't cover. | On our worker | `options.captions.position` |
| `captions.emoji` Emoji pops | Live | A 3D emoji (Fluent Emoji, MIT) springs up above the captions on a word that has one, settles with a float and shrinks away, with a light pop. Loud caption styles only, about one every three seconds at most. In talking edits the AI planner picks the moments in any language; English word lists are the fallback. | On our worker | `options.emojis` |
| `captions.keywords` Key-word captions | Live | About one word per phrase (a number, a name, the point) stays in the style's second colour, a touch bigger, while the spoken word still lights up. In talking edits the AI planner picks them in any language; without it, word lists (English) or word length (other scripts). | On our worker | `options.captions.style` |

### 3. Motion graphics

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `motion.titles` Animated titles | Live | A hook card to open and a call to action to close, in five drawn styles: box, poster, cinema, marker and comic. | On our worker | `options.hookStyle`, `options.graphics`, `options.note` |
| `motion.callouts` Lower thirds and callouts | Live | Short labels that name what is on screen, placed clear of faces in talking videos. Never crowded: up to 4 (subtle) or 7 (rich) on a short video, one per 18 or 9 seconds on a longer one, spread over the whole video with the hook and the call to action always kept. | On our worker | `options.graphics` |
| `motion.text-animation` Text animations | Live | Numbers count up, lists build line by line and key words get emphasis as they are said. | Worker + AI provider | `options.graphics` |
| `motion.velocity` Velocity ramps | Live | Every montage shot races in and drops into slow motion, so each cut lands like a hit, with a deep whoosh where it slows; cuts stay on the beat. Velocity templates use two-beat shots. | On our worker | `options.fx.velocity` |
| `motion.beat-fx` Beat flashes and shakes | Live | A camera shake on every beat and a white flash on every bar (at most one a second). | On our worker | `options.fx.shake`, `options.fx.flash` |
| `motion.character-intro` Character intro | Live | The opening freezes on the subject on a beat: the background turns dark black and white, the subject pops out as a sticker with a white outline, the title slams in with a hit, and the video plays on from the drop. The cut-out is for people only (MODNet at 512 px); on cars and products the intro still freezes and lands, without a cut-out, with a punch-in, flash and jolt. | On our worker | `options.fx.intro` |
| `motion.beat-outline` Beat outline | Live | A glowing neon outline round the person flashes on every beat, in the template's colour. Every shot is judged on a quick look first (size, height in frame, holes, ragged edge), so it only appears where the cut-out is clean; small holes are filled, and parts the model loses for a few frames are mended from the frames around them, so it follows the silhouette. | On our worker | `options.fx.outline` |
| `motion.clone-trail` Clone trail | Live | On the drop and every four bars after, three tinted copies of the person trail behind them and fade, never across a cut and only on shots with a clean cut-out. | On our worker | `options.fx.clones` |
| `motion.transitions` Transitions | Live | Cut, flash, dip, zoom, whip, glitch, blur-in and a warm light leak, chosen per style and never more than the style allows, each with its own sound. | On our worker | `options.animation` |
| `motion.overlays` Dynamic overlays | Live | A progress bar and the watermark on free videos (their sounds come from `audio.sound-design`). | On our worker | `options.watermark` |
| `motion.text-story` On-screen story for silent clips | Live | Footage with no talking still tells a story: a hook that matches the first shot, labels that name each moment as it happens, a big word on the strongest beat and an end card. | Worker + AI provider | `options.graphics` |
| `motion.designed-looks` The 9 styles | Live | The 9 styles, each edited by the director with a skill of its own. Seven are drawn around a person talking to camera, who is cut out of the frame so the graphics sit behind them: Headline (a giant word behind the head finishing every phrase, the words leading into it sliding in above it in thin type, so every word is on screen once and the captions aren't drawn over it; the camera locked on the head: the head is found in every frame of the cut-out, the picture and its cut-out are cropped along its smoothed path as one, a selfie with no room above the head is held lower on fill coloured from the picture's top, and the shots' own punch-ins are left out), Chrome (a chrome word behind the person, glass chips and full-screen scenes, small captions), Gilded (a cream word under a dark gold dusk, gold scenes, a 3D page), Pulse (a glowing blue word, captions on every word), Glass (a neon ribbon and an italic word, frosted cards), Velvet (a wine-red studio, a glass phone card, gold script) and Poster (a new retro poster on every phrase). Headline, Chrome and Gilded cut the person out only while a word is behind them; Poster, Velvet, Pulse and Glass, which put the person on a new background, the whole time, at a finer 256-pixel model input. Two cut no one out: Notebook (the footage in tilted cards on a paper page) and Archive (a story film from a voiceover: a paper city, maps, charts and huge serif words). Every beat has its own sound. When the model loses part of the person for a few frames (a light headscarf against a light wall), the cut-out is mended from the frames around it, so no bite shows on the new background. The person model runs in a thread of its own, so Chrome drawing alongside it is never held up. Mattes and drawings are kept per project, so a text-only change redraws just those beats, and a trim or a reorder runs the person model only on the shots that changed (its answers are kept by picture) and redraws only the beats whose footage moved. Glass's soft glow is one still per section under its moving ribbon (in every loop frame it was most of the drawing time and size). The picture below the captions is kept too (made while the worker is idle), so a new version that keeps the cut and the look only redoes the captions, graphics and sound on top. The person is found with MODNet (Apache-2.0, ONNX Runtime on the worker's CPU), a building block shared with the beat outline, the clone trail and the character intro. If the style can't be drawn, the edit renders with the classic graphics. The eight earlier looks (Depth word, Slam word, Gold word, Halo, Studio, Explainer, Ribbon, Collage) were retired on 13 December 2026; saved edits that used one open with no look. | On our worker (Chrome, driven by puppeteer-core) | `options.design`, `MATTE_THREADS`, `MATTE_WORKERS` |

### 4. Audio editing

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `audio.loudness` Loudness normalisation | Live | Every export lands at the level social apps play at: −14 LUFS with peaks under −2 dBTP. | On our worker | automatic |
| `audio.ducking` Audio ducking | Live | Music drops automatically under speech and comes back in the gaps. | On our worker | `options.music` |
| `audio.voice-enhancement` Voice clean-up | Live | Removes rumble and steady background noise from talking videos, evens out the level of the voice and adds a little presence, the way a podcast editor would. | On our worker | `options.vibe` |
| `audio.music-sync` Music synchronisation | Live | Picks a track that matches the mood (a template can ask for its own feel, such as phonk for a car edit), starts it on a strong bar and lands the cuts on its beats. Seven tracks are built in, including a drift-phonk track. | On our worker | `options.music`, `options.musicSeed` |
| `audio.joins` Click-free joins and fades | Live | Every cut gets a few milliseconds of fade so there are no clicks, and the music fades out at the end. | On our worker | automatic |
| `audio.sound-design` Sound design | Live | Every effect belongs to something on screen (a transition, a zoom, a B-roll cutaway, a title, an emoji, a number landing, list steps rising in pitch) or to a word worth underlining (a till on "money", a shutter on "photo"); placed on its sync point, levelled, lowered under speech, thinned so structure wins. Hype edits get a riser into a bass drop. | On our worker | `options.sfx`, `options.vibe` |
| `audio.sound-library` Sound effects library | Live | 58 kinds of sound from the best source on the machine: our own pack if one is installed, else SFX Kit by Wyzowl (194 CC0 sounds with sync points and levels), else sounds designed in code. | On our worker | `npm run sfx:kit`, `SFX_PRO_DIR` |

### 5. Visual enhancement

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `visual.color-grade` Colour grading | Live | Each style has its own look, with captions kept pure white on top. Templates can swap in their own grade (teal, warm film with grain, punchy reds, black and white, neon) and add cinema bars. | On our worker | `options.colorGrade`, `options.vibe` |
| `visual.hdr` HDR to SDR | Live | iPhone and other HDR footage is tone-mapped so it doesn't look washed out next to normal clips. | On our worker | automatic |
| `visual.reframe` Aspect ratio and smart reframing | Live | One edit, three shapes (vertical, square, wide), cropped around the subject instead of the centre of the frame. When a clip is wider (or taller) than the frame, the crop follows the speaker like a camera operator: still while they sway, a calm pan when they move; two people side by side keep the planner's framing. The editor's preview moves the crop the same way. Subject positions come from the AI viewing, Claude or Groq vision (without an AI key the crop is centred) and the person cut-out model on two frames a second (cached per clip). | Worker + AI provider (up to 24 still frames per clip) | `options.aspect` |
| `visual.camera-moves` Camera moves and zooms | Live | Slow zooms, punch-ins, pans and a controlled shake add movement to still shots. On talking edits, zooms land on the words that matter: a punch on an emphasis, a number or a key word, a slow push on a new point; inside one shot, towards the face, never a soft crop. | On our worker | `options.animation`, `options.zooms` |
| `visual.upscale` Sharp upscaling | Live | Small or cropped footage is scaled with Lanczos and lightly sharpened so it holds up at 1080p. | On our worker | `options.resolution` |
| `visual.stabilize` Video stabilisation | Live | Shaky handheld shots are smoothed, with a slight push-in that hides the moving edge. One switch per shot in the editor, or ask in the chat. Not switched on automatically: frame measurements can't tell camera shake from a fast-moving subject. | On our worker | `shot.stabilize` |
| `visual.blur-fill` Blurred background fill | Live | Sideways or wide clips can show the whole shot inside a vertical video, over a soft blurred copy of themselves, instead of being cropped. | On our worker | `shot.fit` |
| `visual.broll` AI B-roll | Live | When the speaker names something you can see, matching stock footage cuts over them while they keep talking; the planner picks the moments and search words, each cutaway follows its word through later edits. | Worker + Pexels/Pixabay (search words only) | `options.broll`, `PEXELS_API_KEY`, `PIXABAY_API_KEY`, `BROLL_DIR` |
| `visual.quick-view` Quick AI viewing | Live | A vision model (Claude, else Groq's) reads numbered contact sheets of each clip and describes, rates and frames every moment, so the edit opens on a real hook, skips unusable footage and crops around the subject. It reads every clip. | Worker + AI provider (up to 24 still frames per clip) | `CLAUDE_VISION_MODEL`, `VISION_MODEL` |

### 6. Short-form intelligence

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `shortform.talking-clips` Conversational clip extraction | Live | For talking videos, picks the sentences that make one complete point and keeps them in order. | Worker + AI provider | `options.length` |
| `shortform.long-to-shorts` Long video → Shorts | Live | One long talking video becomes 2-5 Shorts in one go, each a different self-contained moment that opens on its strongest line; each avoids the footage the ones before it used. | Worker + AI provider (transcript only) | composer tab, `variations`, `options.length` |
| `shortform.pacing` Storytelling and pacing | Live | Seven styles set how fast the cuts come, how much moves and how the music sits. | On our worker | `options.vibe`, `options.autoVibe` |
| `shortform.edit-like` Edit like this video | Live | Show a video whose editing you love and your footage is edited the same way: its cut rhythm, speed ramps, white flashes, beat shakes, cinema bars, grade, caption look, titles, length and shape. FFmpeg measures what it can (cuts, flashes, ramps, shakes, bars, colour) for free; the vision model (Claude, else Groq's) reads the caption look and titles from its frames and Whisper says how much is spoken; with no key the measurements carry the style alone. Settings the user picked stay theirs, and the reference never appears in the edit. | Worker + AI provider (the reference only) | composer's Edit like a video, `options.pace` |
| `shortform.platform-fit` Social-media formatting | Live | Tells you which platforms the finished file can be posted to as it is. | On our worker | automatic |
| `shortform.chat-edits` Edits in plain words | Live | Ask for a change in a sentence, or tap a suggestion such as shorter, more movement or new music. | Worker + AI provider | automatic |

### 7. Export and quality control

| Skill | Status | What it does | Runs | Controlled by |
|---|---|---|---|---|
| `export.encode` Export format | Live | H.264 and AAC in an MP4 that starts playing while it loads, at 720p or 1080p with a constant frame rate, whatever the source clips were. | On our worker | `options.resolution` |
| `export.quality-check` Quality check before you post | Live | Every finished file is checked the way an editor would: black or frozen frames, loudness and peaks, silence, and the size, frame rate and length the edit asked for. The report shows in the editor and goes back to AI agents. | On our worker | automatic |

## 3. How skills are built in

Skills are not plugins loaded at runtime. Each one is a manifest that points at engine code, so the list of what
KivoEdit can do is always the list of what the code does.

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
| `name`, `description` | Plain words, shown to agents by `kivoedit_list_skills` (under `features`) |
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
- **AI agents (MCP).** `kivoedit_list_skills` lists the 9 styles' skills, then the live features and their options. `kivoedit_get_video` returns the
  quality result with the download link, and `kivoedit_get_frames` shows the agent the frames themselves so it can
  check its own work (`export.agent-review`). Agents tighten pauses and cut ranges with the same rules as the editor
  (`cutting.pause-removal`); docs/MCP.md has every tool and operation.

### Adding a skill

1. Write it in `engine/` as plain TypeScript around FFmpeg. No new runtime without a review.
2. Add a manifest to `engine/skills/registry.ts` with `status: "live"`, its real dependencies and security class.
3. Add or reuse a test in `scripts/skills-check.ts` and list its id under `tests`.
4. Run `npm run skills:check`. It fails if the entry point is missing, a filter is absent or the test fails.

### What the quality check looks at

The picture is measured while the final render pass encodes it (black and frozen frames; the same pass makes the cover
and the timeline strip), the sound in a quick pass over the finished file (after the AAC encoder, so the peaks are the
ones people hear), plus ffprobe:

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

## 4. Left out on purpose

Removed from the catalogue in November 2026 because they would not make a creator's video better today, or they
need a runtime we have not cleared. Revisit only with a real need.

| Idea | Why it is out |
|---|---|
| Multilingual subtitles (translation) | Captions already follow the spoken language; translation adds a step few of our creators asked for |
| HTML motion templates | Needs headless Chrome on the worker for an effect our own drawn graphics already cover |
| Separate-microphone or multi-camera sync | Only matters for multi-camera projects, which KivoEdit does not take |
| Custom LUT upload | Each style already has its own grade; a file upload and parser for a rarely used option |
| Background removal | Needs a segmentation model: licence, GPU cost and privacy review first |
| Face detection for graphics | Needs a face model; captions and labels already keep clear of the speaker in talking videos |

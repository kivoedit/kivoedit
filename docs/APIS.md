# APIs KivoEdit connects to

Checked against each provider's own docs and terms on 29-30 November 2026. Every key goes in `.env` (local) or the
server's environment (production). `npm run check` and the dev Setup page test each key with a free, read-only call.

## What you need to connect

| # | Service | What it powers in KivoEdit | Env var | Cost | Where to get it |
|---|---|---|---|---|---|
| 1 | **Anthropic (Claude)**, the main AI | Claude Haiku 5.5 views every clip from contact sheets of its frames. Claude Opus 5.5 plans every edit, directs the first edit in each of the 9 styles with that style's skill, makes the chat changes and translates captions | `ANTHROPIC_API_KEY` | Pay as you go: Haiku 5.5 $0.10 / $0.50 per 1M tokens (prompts up to 100K), Opus 5.5 $4 / $20. About $0.05 a first edit, $0.33–0.50 with the director, $0.02–0.10 a chat change ([COSTS.md](COSTS.md#3-ai-cost-per-video)) | console.anthropic.com → Settings → API keys |
| 2 | **Groq** (connected) | Captions (Whisper; Claude has no audio input), and the backup AI: it views and plans whenever Claude isn't set up, is slow or busy, or declines | `GROQ_API_KEY` | Free tier for testing; production needs the paid Developer tier (pay as you go) | console.groq.com/keys |
| 3 | **Pexels** | B-roll cutaways: stock footage when the speaker names something you can see | `PEXELS_API_KEY` | Free (200 requests an hour, 20,000 a month; unlimited on request) | pexels.com/api: sign up, the key appears at once |
| 4 | **Pixabay** | Second B-roll source when Pexels has nothing | `PIXABAY_API_KEY` | Free (100 requests a minute) | Log in at pixabay.com, then pixabay.com/api/docs shows your key |
| 5 | **Cloudflare R2**, through its S3 API | Uploads, exports and thumbnails in production (development keeps files on disk) | `STORAGE_DRIVER=s3`, `S3_*` | No egress fees; a free tier of 10 GB, then a small charge per GB stored (check current R2 pricing). Files up to 5 GB per upload | dash.cloudflare.com → R2. Setup in [DEPLOY.md](DEPLOY.md#step-4--storage-cloudflare-r2) |

That is the whole list for this release. Claude is the main AI and Groq the captions and the backup. Everything else
below is either built in (no key) or for later. The 9 styles' skills need no key of their own: they're files KivoEdit
sends to Claude with each request ([SKILLS.md](SKILLS.md)).

### Where each key stands (13 December 2026)

| Service | On the development computer | On kivoedit.com |
|---|---|---|
| Anthropic (Claude) | Connected. The dev key (Default workspace) can use Opus 5.5, Sonnet 5.5 and Haiku 5.5; it expires 11 January 2027 | Not yet. Make a key in its own "Production" workspace with a monthly spend limit, and add it when this release goes live |
| Groq | Connected | Connected |
| Pexels, Pixabay | Not set, so no B-roll | Not set, so no B-roll |
| Cloudflare R2 (replaced Supabase on 16 Dec 2026) | Not used: files stay on disk | Being set up |

Both Anthropic keys draw on the same organisation's credits. Without a Claude key, or when its credits run out,
Groq does the viewing and planning and the director is off.

### Rules that come with these keys

- **Pexels:** show a link to Pexels wherever results appear. The editor's Audio tab lists the B-roll credits with
  links to Pexels and Pixabay. The footage is free for commercial use and may be edited. Don't sell clips unedited.
- **Pixabay:** cache searches for 24 hours and don't hotlink. KivoEdit caches every search for 24 hours and stores the
  clips on its own disk.

## What each key switches on

**No keys (built in):**
- Sound effects from the **SFX Kit by Wyzowl**: 194 sounds, CC0, no credit needed. `npm run sfx:kit` downloads it,
  pinned to one release and checked file by file. The Docker build runs it automatically.
- Fallback sounds built into the code (record scratch, heartbeat, drum roll, crash, slide whistle).
- **3D emojis** on captions: Microsoft Fluent Emoji (MIT licence), in `assets/emoji`.
- Key words in a second caption colour, and zooms that land on them.
- Voice clean-up for talking videos (rumble filter, light denoise, compression, de-esser, -16 LUFS), all in FFmpeg.
- **Cut-out effects** (Character intro, Beat outline, Clone trail): the person model MODNet (Apache-2.0) in
  `assets/models`, run on the worker's CPU. Nothing is sent anywhere and nothing is paid per edit. It cuts out people;
  intros on cars and products freeze without a cut-out.

**`ANTHROPIC_API_KEY`:** viewing the clips, planning the edit, chat changes and caption translation. Claude views every
clip from numbered contact sheets of its frames to find the best moments, the hook and the subject; FFmpeg's
measurements add motion and sound, which still frames can't show. Plans come back as JSON held to a schema (structured
outputs), with adaptive thinking at a low (viewing, translation) or medium (planning) effort. The models are settings:
`CLAUDE_VISION_MODEL` (default `claude-haiku-5-5`), `CLAUDE_PLANNER_MODEL` and `CLAUDE_PRO_MODEL` (default
`claude-opus-5-5`, which plans and directs each style with its skill, with Anthropic's server-side fallback when it
declines; `off` hands that job to Groq), and `CLAUDE_EDITOR_MODEL` (default `claude-sonnet-5-5`, which makes the chat
changes: the same cuts as Opus for half the cost, [COSTS.md](COSTS.md); `off`: the model that plans makes them). One key
covers every Claude model, so mixing models needs no other connection.
`npm run check` looks each model up with a free, read-only call.

**`GROQ_API_KEY`:** captions (Whisper word timestamps) always, and the same viewing and planning as Claude whenever
Claude isn't set up, is slow or busy, or declines. Every AI call has a deadline: Claude, then `GROQ_PLANNER_MODEL`,
then `GROQ_FALLBACK_MODEL`, then the rule-based editor. With neither key, FFmpeg's measurements and the rule-based
editor make the edit, with no captions.

**Edit like this video** (the composer's reference video): FFmpeg measures the cuts and pacing, flashes, speed ramps,
shakes, cinema bars and colour for free. The vision model (Claude, else Groq's) then reads two contact sheets of its frames for the
caption look, titles, on-screen text and emojis, and Whisper transcribes its sound to tell how much of it is spoken.
Transitions and the music's feel aren't read: frames can't show them. With no key the measurements alone carry the
style. Only the reference is sent for this, never the user's footage. TikTok, YouTube and Instagram links need
`YTDLP_PATH`; otherwise users upload the file or paste a Google Drive, Dropbox or direct link.

**`PEXELS_API_KEY` / `PIXABAY_API_KEY`:**
- **B-roll** in talking videos. The AI planner picks the moments and the search words; without AI, a word list does.
- A folder of your own clips also works: set `BROLL_DIR` and name each file by what it shows ("coffee pouring.mp4").
- Users switch B-roll off per video (Options → B-roll cutaways, or in the editor).

## Monthly cost at launch (about 500 videos)

| Item | Cost |
|---|---|
| Claude (viewing the clips, planning, the director, chat changes) | About $0.05 a first edit, $0.33–0.50 with the director, $0.02–0.10 a chat change; each plan's allowances cap it ([COSTS.md](COSTS.md#3-ai-cost-per-video)) |
| Groq (captions, and the backup AI) | Well under $0.01 a video (Whisper is $0.04 an hour of audio) |
| Pexels + Pixabay | $0 |
| Cloudflare R2 | Free up to 10 GB, then per GB stored; downloads free |

The per-edit cost with Claude was measured on real edits in December 2026 (each job's `report.json` prices every
Claude and Groq call). Both providers' prices are in [COSTS.md](COSTS.md); for Groq's vision model, check
console.groq.com/docs/models.

## Music and sounds: what we can buy, and what we can't

Only two kinds of purchase can go into KivoEdit: a **platform or API licence** that covers our users' videos, or a
**written copyright transfer** (work we commission and then own). A normal licence for one creator's own videos, like
Lapoz's or a stock pack's, can't be passed on to our users.

| Option | What it is | Price (Nov 2026) | Status |
|---|---|---|---|
| **Epidemic Sound partner API** | Their music and sound effects inside our app; users need no Epidemic account | Free self-serve tier for prototyping; live use by contract (order form) | **Apply now** at epidemicsound.com/business/developers. Best fit: creators already know the catalogue. |
| Mubert Business | AI music, with the sublicence our users need when they export and post | About $149-199 a month | Later, once revenue covers it. |
| ElevenLabs Music | AI music made for each video | Scale plan ($299/month) for a company's music rights | Later. |
| Google Lyria 3 / 3.5 | AI music, very cheap | About $0.04 per 30 s clip, $0.08 per full song | On hold: Google's terms don't clearly allow putting its music inside a product. Ask Google before using it. |
| **Our own sound pack** | About 100 sounds commissioned from a sound designer, copyright transferred in writing | Roughly $100-300 | Optional. Drop the files in `assets/sfx/pro` with a `manifest.json` (same fields as the kit: category, sync, lufs); it takes over every category it fills. |

Until music is licensed, edits use KivoEdit's own 7 tracks, synthesized in code by `scripts/make-music.ts` (or none),
and creators can add a trending sound when they post. No ElevenLabs service is used.

## Optional later: not built yet, with the exact API to use

| Feature | API | Price (Nov 2026) | Note |
|---|---|---|---|
| AI-generated B-roll (for what stock can't show) | fal.ai queue API (`FAL_KEY`): `minimax/h3-max-turbo/text-to-video` or `fal-ai/kling-video/v2.6/pro/text-to-video` | $0.04/s at 768p (MiniMax), $0.07/s (Kling, audio off): about $0.20-0.35 per 5 s clip | Good Pro-plan extra. The model pages don't state a licence, so check before launch. |
| Foley from the picture (sounds for B-roll and action) | fal.ai `mirelo-ai/sfx2.0/video-to-audio` | $0.015 per second | Marked "commercial use". Avoid `fal-ai/mmaudio-v2`: its weights are non-commercial. |
| Translate and dub videos | ElevenLabs Dubbing (`POST /v1/dubbing/project`) and Sync.so lip-sync (`lipsync-2`) | $2.20/min dubbing, $3/min lip-sync | A strong upsell later. Check ElevenLabs' OEM terms first (they govern putting its service inside another product). |
| Eye-contact correction | None worth using | — | No pay-per-use API is left. NVIDIA Maxine needs an AI Enterprise licence (about $4,500 per GPU per year) and your own GPU. |

## Looked at and turned down

- **Remotion** 4.0 (used 9 to 11 December 2026, then taken out): React compositions rendered in headless Chrome. Free
  for companies of up to 3 people (freelancers and contractors count), then $0.01 a render with a $100 monthly minimum.
  The engine stays FFmpeg only: the looks and motion graphics are our own pages, drawn by our own Chrome layer
  (`engine/html-layer.ts`, puppeteer-core with the system Chromium), with the same pictures and no licence or bundle
  step.

- **Lapoz.app** (₹1,999 for 9 skills; licence updated 10 November 2026): Claude Code skill folders that run on the
  buyer's own computer. Buying gives a licence, not ownership; it covers videos for yourself, your business or your
  clients, and forbids passing the skills on or building a competing product, which KivoEdit is. No refunds. Only a
  written white-label licence from Lapoz would change this. Its looks are the same kind as the ones KivoEdit retired.
- **ElevenLabs sound effects and studio sound** (removed 29 November 2026): the Sound Effects terms (updated 9 October
  2026) forbid making its sounds available as part of a sound library or collection, which our planned pro library
  would have been, and putting the service inside our product falls under its separate OEM terms. Studio sound cost
  ~$0.12 per source minute. The FFmpeg voice clean-up stays.
- **Submagic API**: the only API that returns a full agent edit with sound effects (Iris). Its terms grant a
  "personal, non-transferable" licence, so it can't power a product we resell.
- **Klap, Vizard, OpusClip and Descript APIs**: they clip and caption, but the terms bar resale (Klap's are the most
  open) and they don't do what our engine does.
- **GIPHY API**: needs a "Powered by GIPHY" mark wherever it's used, production keys are approved case by case, and
  many GIFs carry third-party copyright that GIPHY can't clear for our users' exported videos. KivoEdit draws its own
  stickers instead.
- **Freesound API**: free for non-commercial use only; commercial use needs a negotiated agreement. The SFX Kit (CC0)
  replaces it.
- **HeyGen HyperFrames** (Apache-2.0): free, and built the same way as our 9 styles' pages. Ideas only. Its bundled
  Pixabay sounds and its MusicGen fallback (non-commercial) are not used.

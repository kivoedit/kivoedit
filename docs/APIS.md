# APIs KivoEdit connects to

Checked against each provider's own docs and terms on 28 November 2026. Every key goes in `.env` (local) or the
server's environment (production). `npm run check` and the dev Setup page test each key with a free, read-only call.

## What you need to connect

| # | Service | What it powers in KivoEdit | Env var | Cost | Where to get it |
|---|---|---|---|---|---|
| 1 | **Groq** (connected) | Captions (Whisper), the AI editor that plans every cut (gpt-oss-120b), quick AI viewing | `GROQ_API_KEY` | Free tier; pay-as-you-go about $0.002 per edit | console.groq.com/keys |
| 2 | **Google Gemini** (connected, free tier) | Watches the footage to find the best moments | `GEMINI_API_KEY` | Turn on billing before launch: the free tier allows ~20 requests a model a day | aistudio.google.com/apikey |
| 3 | **Pexels** (new) | B-roll cutaways: stock footage when the speaker names something you can see | `PEXELS_API_KEY` | Free (200 requests an hour, 20,000 a month; unlimited on request) | pexels.com/api: sign up, the key appears at once |
| 4 | **Pixabay** (new) | Second B-roll source when Pexels has nothing | `PIXABAY_API_KEY` | Free (100 requests a minute) | Log in at pixabay.com, then pixabay.com/api/docs shows your key |
| 5 | **ElevenLabs** (new) | AI-made sound effects for specific moments; a pro sound library; studio sound (voice isolator) | `ELEVENLABS_API_KEY` | **Starter $6/month** (30k credits) is enough to launch; Creator $22/month (121k) as you grow | elevenlabs.io → subscribe → Settings → API keys (give it Sound Effects, Voice Isolator and User read access) |

That is the whole list for this release. Everything else below is either built in (no key) or optional for later.

### Rules that come with these keys

- **ElevenLabs:** only paid plans may use the sounds in customers' videos. The free plan is non-commercial and
  requires crediting "elevenlabs.io", so don't launch on it. `npm run check` warns when the key is on the free plan.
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

**`PEXELS_API_KEY` / `PIXABAY_API_KEY`:**
- **B-roll** in talking videos. The AI planner picks the moments and the search words; without AI, a word list does.
- A folder of your own clips also works: set `BROLL_DIR` and name each file by what it shows ("coffee pouring.mp4").
- Users switch B-roll off per video (Options → B-roll cutaways, or in the editor).

**`ELEVENLABS_API_KEY` (paid plan):**
- **AI sound effects.** The planner can ask for a specific sound ("glass shattering"), which is generated once and
  cached by prompt. At most `SFX_AI_MAX` (default 3) are generated per edit. Set `SFX_AI=off` to stay on the library.
- **Pro sound library:** `npm run sfx:library` shows the plan and its cost; `npm run sfx:library -- --yes` builds it.
  That is about 110 sounds at ~200 credits each, which fits in one Starter month. It replaces the SFX Kit in every
  category it fills.
- **Studio sound:** with `VOICE_ISOLATION=elevenlabs`, talking clips are cleaned of echo, traffic and background music
  before editing.
  - Cost: about $0.12 a minute of source footage, cached per clip.
  - Leave it off at launch, or keep it for the Pro plan. 500 videos with 2 minutes of footage each is about $120 a month.

## Monthly cost at launch (about 500 videos)

| Item | Cost |
|---|---|
| Groq (captions + planning) | ~$1–5 |
| Gemini with billing on | ~$5–15 |
| Pexels + Pixabay | $0 |
| ElevenLabs Starter (AI sound effects; library sounds cost nothing per video) | $6 |
| Studio sound (optional) | ~$0.12 per source minute |

## Optional later: not built yet, with the exact API to use

| Feature | API | Price (Nov 2026) | Note |
|---|---|---|---|
| AI-generated B-roll (for what stock can't show) | fal.ai queue API (`FAL_KEY`): `minimax/h3-max-turbo/text-to-video` or `fal-ai/kling-video/v2.6/pro/text-to-video` | $0.04/s at 768p (MiniMax), $0.07/s (Kling, audio off): about $0.20–0.35 per 5 s clip | Good Pro-plan extra. The model pages don't state a licence, so check before launch. |
| Foley from the picture (sounds for B-roll and action) | fal.ai `mirelo-ai/sfx2.0/video-to-audio` | $0.015 per second | Marked "commercial use". Avoid `fal-ai/mmaudio-v2`: its weights are non-commercial. |
| AI music made for each video | ElevenLabs Music (`POST /v1/music`, model `music_v2_5`) | $0.15/min | A company needs the **Scale plan ($299/month)** for music rights. Until then, keep the music library. |
| Licensed music library | Epidemic Sound partner API or Soundstripe API | By contract | Sales calls. Worth it once revenue covers it. |
| Translate and dub videos | ElevenLabs Dubbing (`POST /v1/dubbing/project`) and Sync.so lip-sync (`lipsync-2`) | $2.20/min dubbing, $3/min lip-sync | A strong upsell later. |
| Eye-contact correction | None worth using | — | No pay-per-use API is left. NVIDIA Maxine needs an AI Enterprise licence (about $4,500 per GPU per year) and your own GPU. |

## Looked at and turned down

- **Lapoz.app** (₹1,999, 9 skills): Claude Code skill folders that run on the buyer's own Mac. The licence forbids
  using them to build a competing product, and there are no refunds. It renders the same way KivoEdit's designed looks
  do (HTML drawn by Chrome, frame by frame), so it's a benchmark only. Buying a copy to compare against is allowed;
  copying its templates or sounds isn't.
- **Submagic API**: the only API that returns a full agent edit with sound effects (Iris). Its terms grant a
  "personal, non-transferable" licence, so it can't power a product we resell.
- **Klap, Vizard, OpusClip and Descript APIs**: they clip and caption, but the terms bar resale (Klap's are the most
  open) and they don't do what our engine does.
- **Freesound API**: free for non-commercial use only; commercial use needs a negotiated agreement. The SFX Kit (CC0)
  replaces it.
- **Remotion**: we'd have to rewrite the renderer in React, then pay $0.01 a render once the team passes 3 people.
- **HeyGen HyperFrames** (Apache-2.0): free, and built the same way as our designed looks. Ideas only. Its bundled
  Pixabay sounds and its MusicGen fallback (non-commercial) are not used.

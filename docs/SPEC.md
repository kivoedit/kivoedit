# KivoEdit — MVP Spec & Architecture

> Working name: **KivoEdit**. Status: draft v1 (2026-11-10). Owner: founder + Claude (eng/CEO).
> Launch budget: **< $200 total** (domain, servers, AI, first users).

---

## 1. One-liner

**Drop your raw clips. Pick a vibe, a length and how much animation. Get a ready-to-post reel in minutes.**

KivoEdit is a fully automatic AI video editor for short-form creators. It is built for the footage other tools handle badly: **many raw phone clips with little or no talking**, such as vlogs, gym, travel, food, day-in-the-life and events.

## 2. Problem & evidence

- Creators spend hours editing every short (one creator we know: ~5 h per video in CapCut).
- Existing "AI editors" are built around the **transcript** (Captions, Descript, Submagic, Opus Clip). They work for one talking-head clip. They do little for 10–30 clips with no dialogue.
- The new agentic editors (Cardboard YC W26, Mosaic, Broll) are very early, and nobody has won the category.
- The #1 complaint across the category is **billing**: surprise credit burn, paywalls after editing, trouble cancelling (seen in Captions, Descript and Higgsfield reviews). Honest billing is a differentiator for us.

## 3. Target user (ICP)

**Primary:** creators with 1k–100k followers who post vlog, lifestyle, gym, travel or food content 3–7× a week on Reels, Shorts or TikTok. They shoot on a phone and edit in CapCut, VN or InShot today.

**Secondary (later):** small businesses (gyms, cafés, salons, real estate) and social media managers who pay freelance editors.

**Not targeting:** casual users editing family videos (they won't pay), professional filmmakers (they want full control).

**Markets:** global from day 1, with regional pricing (tier 1 in USD; India and other tier 2 markets at purchasing-power prices).

## 4. MVP scope

### In scope
1. Google sign-in.
2. Upload 1–30 clips (max 15 min of footage in total on paid plans), compressed **in the browser** first.
3. Options screen:
   - **Vibe** (6 presets): Aesthetic · Hype · Cinematic · Funny · Vlog/Storytime · Fitness
   - **Length**: 15 / 30 / 45 / 60 / 90 s
   - **Animation level**: Minimal / Medium / Max (zooms, shakes, transitions, text pops)
   - **Captions**: on or off, plus a style (6 styles)
   - **Music**: auto (from the built-in library, matched to the vibe) / none / keep original audio
   - Optional free-text note ("start with the sunset shot", "make it funny")
4. Automatic edit, about 2–5 minutes. Show progress, plus an email/in-app notice when it's done.
5. **Preview before any paywall.** The free tier watermarks the output; it doesn't block the preview.
6. **One-tap fixes** (each re-render is cheap): Swap a clip · Shorter/Longer · Less/More animation · Change music · Change captions · Regenerate. Up to 5 free fixes per video.
7. Download as MP4, 1080×1920.
8. Plans and billing, with one-click cancel.
9. Affiliate program (30% recurring). Launch it within 30 days of the first paying customer.

### Out of scope for the MVP (Phase 3+)
Full manual timeline editor · native mobile apps (we ship a mobile-friendly web app / PWA) · AI-generated B-roll · AI voiceover · 4K export · team workspaces · direct posting to TikTok/IG · brand kits · uploading your own music (licensing risk).

## 5. User flow

```
Landing → Sign in with Google → New video
  → Drop clips (browser compresses + uploads in parallel, progress bar)
  → Options (vibe, length, animation, captions, music, note)  ← user picks while upload finishes
  → "Editing…" (stages: Watching your clips → Planning the edit → Rendering)
  → Preview player + fix buttons
  → Download (paid = clean 1080p; free = watermark 720p)
```

Target: **under 5 minutes from first upload to first preview** for 5 min of footage.

## 6. Plans & pricing

We count **videos, not credits**. That's simple and avoids the "where did my credits go" complaint.

| Plan | Price (tier 1) | Price (India) | Videos/mo | Footage per video | Output | Extras |
|---|---|---|---|---|---|---|
| Free | $0 | ₹0 | 2 lifetime | 3 min | 720p, watermark | — |
| Creator | $19/mo | ₹499/mo | 30 | 15 min | 1080p, no watermark | 5 fixes/video |
| Pro | $39/mo | ₹999/mo | 100 | 30 min | 1080p | Priority queue, 10 fixes/video |

- Annual plans: 2 months free.
- Failed render → the video doesn't count (automatic refund to the usage ledger).
- Cancel in one click from settings. Show the renewal date clearly at checkout.
- Regional pricing comes from the user's billing country (handled by the payment provider), not their IP.

**Unit economics target:** ≤ $0.15 AI + infra cost per video → a Creator plan using all 30 videos costs ~$4.50, or ~76% gross margin in the worst case. Typical usage is lower.

## 7. System architecture

```
┌────────────── Browser (Next.js web app / PWA) ──────────────┐
│ Mediabunny/WebCodecs: compress 4K → 1080p H.264 (~8 Mbps)   │
│ Multipart upload directly to R2 via presigned URLs          │
└───────────────┬─────────────────────────────────────────────┘
                │ HTTPS
┌───────────────▼──────────────── VPS (Docker Compose) ───────┐
│ Caddy (TLS)                                                  │
│ web: Next.js (UI + API routes)                               │
│ postgres  · redis (BullMQ)                                   │
│ worker ×N: Node + FFmpeg (analyze → plan → render)           │
└───────┬───────────────────────┬──────────────────────────────┘
        │                       │
   Cloudflare R2           External APIs
   (raw, proxies,          Groq: vision model (footage understanding), gpt-oss (planning)
    renders, backups)      Groq Whisper turbo (transcripts)
                           Payment provider (MoR) · Resend (email)
```

Everything runs on one VPS at launch. Scaling = more worker containers, then more worker VPSs pointing at the same Redis/Postgres. The web app and workers share one codebase.

### Tech stack

| Layer | Choice | Why |
|---|---|---|
| Web app | Next.js (App Router) + TypeScript + Tailwind | Fast to build, one language end to end |
| Auth | Auth.js (Google provider), database sessions | Free, simple |
| DB | Postgres 16 (on the VPS) + Drizzle ORM | Free, lightweight, typed |
| Queue | Redis + BullMQ | Retries, priorities, concurrency limits |
| Storage | Cloudflare R2 | No egress fees, 10 GB free tier |
| Compression in browser | Mediabunny (WebCodecs) | Cuts upload size and processing 5–10×; falls back to uploading the original |
| Footage understanding | Groq vision model on numbered contact sheets of frames, merged with FFmpeg measurements (motion, exposure, colour, sound) | Views footage with no speech in seconds; FFmpeg adds what still frames can't show |
| Transcription | Groq whisper-large-v3-turbo (word timestamps) | ~$0.04 per hour of audio |
| Edit planner | Groq gpt-oss-120b (configurable; gpt-oss-20b as fallback, then the rule-based planner) | One vendor and one key for all the AI; cheap, fast |
| Render | FFmpeg + libass (ASS captions) | Free, deterministic, runs on CPU |
| Music beat data | Pre-computed offline (librosa) for our own track library | No runtime cost |
| Payments | Whop (checkout, renewals, payouts) | Hosted checkout, global cards and wallets, regional prices |
| Email | Resend (free tier) | Render-done notices |
| Monitoring | Sentry (free) + UptimeRobot (free) | Basics |
| Deploy | Docker Compose on the VPS, GitHub Actions → SSH deploy | Simple, $0 |

## 8. Processing pipeline (the core)

The rule: **the AI decides _what_; deterministic code decides _how_.** The LLM never writes FFmpeg commands. It outputs an Edit Decision List (EDL) as JSON. Our code validates it, snaps cuts to beats, and renders.

### Stage 1 — Ingest (per clip, parallel)
- `ffprobe` → duration, fps, rotation, resolution, audio presence.
- Create a low-res proxy (480p, 2 fps visual sampling) for analysis.
- Reject or warn: corrupt files, clips under 0.5 s, more than 30 clips.

### Stage 2 — Understand (per clip, parallel)
- **Groq vision model** with numbered 3×3 contact sheets of the proxy's frames (about one every 1.5 s, 4–24 per clip) → a rating per frame, merged with FFmpeg's motion and audio measurements into segments:
  ```json
  {
    "segments": [{
      "start": 3.2, "end": 7.9,
      "description": "close-up of latte art being poured",
      "tags": ["food", "close-up", "slow-motion-worthy"],
      "interest": 0.86,          // how engaging this moment is
      "quality": 0.91,           // sharpness, exposure
      "motion": "low|medium|high",
      "subject_box": [0.31, 0.22, 0.42, 0.55],  // normalized, for vertical crop
      "has_speech": false,
      "best_moment": 5.1
    }]
  }
  ```
- If the clip has speech → **Groq Whisper** for word-level timestamps (used for captions and for not cutting mid-sentence).
- Cache analysis per asset hash, so "regenerate" doesn't re-analyze.

### Stage 3 — Plan
- Input: all segments + transcripts + user options + vibe preset rules + the chosen music track's beat grid.
- **Planner LLM** → EDL JSON:
  ```json
  {
    "duration": 30,
    "music": { "track_id": "hype_07", "start": 12.0, "volume": 0.8, "duck_under_speech": true },
    "timeline": [{
      "asset_id": "a1", "in": 5.0, "out": 6.4,
      "crop": "auto_subject",
      "speed": 1.0,
      "effects": [{ "type": "zoom_in", "from": 1.0, "to": 1.15 }],
      "transition_in": "cut|flash|whip|zoom|fade",
      "text": { "content": "best latte in town", "style": "pop", "at": 0.2 }
    }],
    "captions": { "enabled": true, "style": "bold_yellow" },
    "hook": "first shot = highest interest segment"
  }
  ```
- **Validation + repair (code):** zod schema; clamp in/out to the asset's real duration; snap cuts to the nearest beat (±120 ms); enforce the target length ±1 s; cap effects per second according to the animation level; drop overlapping or duplicate segments. If the plan is invalid after repair → one retry with the error messages, then fall back to a rule-based planner (pick the top-N segments by interest × quality, cut on beats).
- **Vibe presets** are data files (pacing range, transition set, effect palette, caption style, music mood). That keeps editing style controllable and tunable without prompt changes.

### Stage 4 — Render
- EDL → generate an FFmpeg filtergraph: trim, crop/scale to 1080×1920 (subject-aware crop for landscape clips), speed, zoom/shake via `zoompan`/`crop` expressions, transitions via `xfade`, text overlays and captions via an ASS file (libass), music mix with sidechain ducking under speech.
- Encode with libx264 `-preset veryfast -crf 21`, AAC 160k. Free tier: 720p + watermark.
- Expected render time: ~40–90 s for a 30–60 s reel on 4 vCPU.
- Upload the output to R2 and return a signed URL.

### Stage 5 — Fix loop
Each fix button changes the request and re-runs **only Plan + Render** (analysis is cached):
- *Swap clip* → mark a segment excluded → re-plan with a constraint.
- *Shorter/Longer* → change the target duration.
- *Less/More animation* → change the animation level.
- *Change music* → new track → re-snap cuts.
- *Regenerate* → new planner seed.

### Timing & cost budget (5 min of footage → 45 s reel)

| Stage | Time | Cost |
|---|---|---|
| Upload (compressed) | 0.5–2 min (user's network) | $0 |
| Ingest + understand | 20–60 s | ~$0.02–0.10 |
| Transcribe (if speech) | 2–5 s | ~$0.001 |
| Plan | 10–20 s | ~$0.01–0.03 |
| Render | 40–90 s | ~$0 (own CPU) |
| **Total** | **~2–5 min** | **~$0.05–0.15** |

*These are budgets, not measurements: the per-edit cost on the Groq-only setup is still to be measured before launch. Check Groq's model prices on console.groq.com/docs/models.*

## 9. Data model (Postgres)

```
users            id, email, name, image, country, created_at
accounts/sessions (Auth.js tables)
subscriptions    id, user_id, plan, status, provider, provider_sub_id, period_end, region_price
projects         id, user_id, title, status(draft|uploading|processing|ready|failed), options_json, created_at
assets           id, project_id, r2_key, sha256, duration, width, height, fps, has_audio, status
analyses         asset_sha256 (pk), segments_json, transcript_json, model, created_at   -- cache shared by hash
edits            id, project_id, version, edl_json, parent_edit_id, fix_type, created_at
renders          id, edit_id, r2_key, resolution, watermark, status, duration_ms, error, created_at
usage_ledger     id, user_id, project_id, delta(+1/-1), reason(render|refund|grant), period, created_at
referrals        id, affiliate_user_id, referred_user_id, code, commission_pct, created_at
music_tracks     id, title, mood, bpm, beats_json, r2_key, license
```

Video quota = `SUM(usage_ledger.delta)` for the current period. A render is charged only on success, so a failure never costs the user.

## 10. API surface (Next.js route handlers)

```
POST /api/projects                       create draft project
POST /api/projects/:id/uploads           get presigned multipart URLs for N files
POST /api/projects/:id/uploads/complete  finalize assets
POST /api/projects/:id/generate          options → enqueue analyze+plan+render
GET  /api/projects/:id                   status, stages, latest render URL
POST /api/projects/:id/fix               { type, params } → enqueue plan+render
GET  /api/projects                       list user's projects
GET  /api/me/usage                       videos used/remaining, plan
POST /api/billing/checkout               plan → MoR checkout URL
POST /api/billing/portal                 manage/cancel
POST /api/webhooks/payments              subscription events (signature-verified, idempotent)
```

Jobs (BullMQ): `ingest` → `understand` (fan-out per asset) → `plan` → `render`. Concurrency: 1 render per 4 vCPU. Paid plans get higher queue priority than free.

## 11. Storage lifecycle (cost control)

| Object | Kept for |
|---|---|
| Raw uploads | **48 h** after the project is ready (needed for fixes), then auto-deleted (R2 lifecycle rule) |
| Proxies | 48 h |
| Renders | Free: 7 days · Paid: 30 days |
| Analysis JSON | Kept (tiny), so re-uploading the same clip is instant |
| DB backups | Nightly `pg_dump` to R2, kept 14 days |

The UI says clearly that raw clips are deleted after 48 h.

## 12. Abuse & safety

- Google sign-in required. One free allowance per Google account. Rate limit: 3 projects/hour on free.
- Hard caps checked server-side: file count, total duration, file size, resolution.
- Limit concurrent jobs per user.
- The ToS forbids illegal and NSFW content.
- Music: only tracks we have a clear license for (CC0 / purchased royalty-free library). We store the license per track.
- Privacy: footage is used only to make the user's video. No training. Stated in the privacy policy.

## 13. Infrastructure & launch budget

| Item | Choice | Cost (first ~3 months) |
|---|---|---|
| Domain | .com or .ai via Cloudflare Registrar | ~$12 (.ai costs more) |
| Server | 1 VPS, 4–8 vCPU / 8–16 GB RAM (compare Hetzner, Contabo, Oracle free ARM; Hetzner raised CPX/CCX prices sharply in June 2026) | ~$15–25/mo → ~$60 |
| Storage | Cloudflare R2 (10 GB free, then ~$0.015/GB) | ~$0–5 |
| DB/Redis | On the VPS | $0 |
| Email/monitoring | Resend, Sentry, UptimeRobot free tiers | $0 |
| AI APIs | ~400–1,000 videos | ~$50 |
| Payments | MoR, per transaction only | $0 upfront |
| **Getting users** | Seed 10–20 creators, start the affiliate program | ~$70 |
| **Total** | | **~$190** |

**Scaling:** one 4–8 vCPU worker ≈ 40–60 renders/hour. Add a worker VPS once the queue wait goes over ~5 min at peak. Roughly 5 Creator subscribers pay for each extra worker, so costs grow only with revenue.

**Not using:** Vercel Hobby (its terms don't allow commercial use); GPU servers (not needed; FFmpeg on CPU is enough).

## 14. Phases & milestones

### Phase 0 — Validate (weeks 1–2) ⚠️ do not skip
- Build the pipeline as a **CLI script only** (ingest → understand → plan → render). No web UI, no auth, no billing.
- Get raw footage from **10 real creators** (start with our creator friend) and send them the results.
- **Gate to continue:**
  - ≥ 6/10 say they would post it with ≤ 2 changes
  - ≥ 3/10 pre-pay or commit to pay
  - Median pipeline time ≤ 5 min, cost ≤ $0.15/video
- If the gate fails: fix quality (prompts, vibe presets, rules) before building any UI.

### Phase 1 — MVP app (weeks 3–6)
Auth · upload with browser compression · options screen · job status · preview · fix buttons · download · free tier with watermark · usage ledger.

### Phase 2 — Launch (weeks 7–8)
Payments + regional pricing · one-click cancel · affiliate program · landing page · first 20 SEO pages ("AI gym reel editor", "AI travel vlog editor", …) · a before/after demo content engine (we post KivoEdit edits of real raw footage daily).

### Phase 3 — Grow (after first 50 paying users)
More vibes · PWA polish · direct posting · brand kit · AI B-roll (as a feature) · team plan.

## 15. Success metrics

| Metric | Target |
|---|---|
| Time to first preview | < 5 min (5 min footage) |
| Post-as-is rate (user downloads without fixes or with ≤ 2 fixes) | ≥ 50% |
| Free → paid conversion | ≥ 4% |
| Month-1 paid retention | ≥ 60% |
| Cost per video | ≤ $0.15 |
| Render failure rate | < 2% |

## 16. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Edits feel generic or boring | Churn, kills the product | Phase 0 gate; vibe presets as tunable data; test against real creators' footage weekly |
| Big player ships the same thing (Captions, CapCut, Adobe) | Harder acquisition | Own the non-speech multi-clip niche, plus price, India and tier 2 focus, honest billing |
| AI price changes (Groq can reprice or retire a model) | Margin | Planner and vision models are configurable, with fallback models; cache analysis; low-res proxies |
| Upload too slow on mobile networks | Drop-off | Browser compression, parallel multipart upload, resumable |
| Free-tier abuse | Burns AI budget | Google sign-in, 2 lifetime videos, rate limits, footage caps |
| Music copyright | Takedowns | Only licensed library tracks; no user-uploaded music in the MVP |
| Single VPS goes down | Downtime | Nightly backups to R2; documented rebuild in < 1 h; add a 2nd box after revenue |
| No distribution | No revenue | Budget split ~50% toward users; affiliates; daily before/after content; SEO pages |

## 17. Open questions (founder to decide)

1. **Final name + domain.** "KivoEdit" is a working name; check trademark and domain availability.
2. **Payment provider.** Decided: Whop. Verify payout setup for an India-based founder and tax handling in target countries before launch.
3. **Music library.** Which licensed royalty-free source, and the budget for it.
4. **Phase 0 creators.** Names of the first 10 creators willing to send raw footage.
5. **Distribution plan.** Where the first 100 users come from (creator outreach, affiliates, daily before/after content).

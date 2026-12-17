# KivoEdit: notes for Claude Code

Read `AGENTS.md` (this Next.js version differs from training data) and `docs/DEVELOPER.md` (how the whole system
works, where everything lives, current status) before starting work.

- Merging to `main` deploys to kivoedit.com automatically within about 10 minutes. Keep `main` releasable.
- Never put secrets (API keys, passwords, SSH keys, `.env` values) in code, commits, docs or chat.
- Never invent reviews, users or results for the site.
- Before pushing: `npm run typecheck`, `npx tsx scripts/skills-check.ts`, and `npm run build` for UI changes.
- Keep `docs/DEVELOPER.md` up to date when something important changes.

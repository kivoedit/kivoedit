# syntax=docker/dockerfile:1
# One image for the web app, the worker and migrations (different commands in compose.prod.yml).

FROM node:24-trixie-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- dependencies (incl. dev deps: tsx runs the worker and migrations) ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- build the Next.js app ----
FROM deps AS build
# Public values that cached pages (the new home page) render at build time; compose.prod.yml fills them from
# .env.production. They re-render with the server's own settings every 10 minutes, so these only matter right after a
# deploy. Never pass secrets here: build args stay readable in the image history.
ARG APP_URL SUPPORT_EMAIL LEGAL_ENTITY LEGAL_ADDRESS LEGAL_JURISDICTION SIGNUP_OPEN
COPY . .
RUN npm run build
# Sound effects: SFX Kit by Wyzowl (CC0), pinned and checksummed. Without it the engine falls back to its built-in sounds.
RUN npx tsx scripts/sfx-kit.ts || echo "SFX Kit download failed: edits will use the built-in sounds"

# ---- runtime ----
FROM base AS runner
ENV NODE_ENV=production
# FFmpeg 7 (libass, libx264, zimg) + open-license fonts for captions (Montserrat, Noto incl. Devanagari), and Chromium,
# which draws the motion graphics and designed looks (engine/html-layer.ts; the person cut-out model ships in
# assets/models).
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg chromium fonts-montserrat fonts-noto-core fontconfig ca-certificates tini \
  && rm -rf /var/lib/apt/lists/* \
  && fc-cache -f
ENV CHROME_EXECUTABLE=/usr/bin/chromium

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY package.json package-lock.json next.config.ts tsconfig.json instrumentation.ts ./
COPY app ./app
COPY components ./components
COPY db ./db
COPY engine ./engine
COPY lib ./lib
COPY worker ./worker
COPY scripts ./scripts
COPY --from=build /app/assets ./assets

RUN mkdir -p /app/.volt && chown -R node:node /app/.volt /app/.next
USER node
EXPOSE 3100
ENTRYPOINT ["tini", "--"]
CMD ["npx", "next", "start", "-p", "3100"]

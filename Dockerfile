# syntax=docker/dockerfile:1
# One image for the web app, the worker and migrations (different commands in compose.prod.yml).

FROM node:24-trixie-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- dependencies (incl. dev deps: tsx runs the worker and migrations) ----
FROM base AS deps
# The designed looks draw graphics with the system Chromium (installed in the runtime stage), not Puppeteer's own.
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- build the Next.js app ----
FROM deps AS build
COPY . .
RUN npm run build
# Sound effects: SFX Kit by Wyzowl (CC0), pinned and checksummed. Without it the engine falls back to its built-in sounds.
RUN npx tsx scripts/sfx-kit.ts || echo "SFX Kit download failed: edits will use the built-in sounds"

# ---- runtime ----
FROM base AS runner
ENV NODE_ENV=production
# FFmpeg 7 (libass, libx264, zimg) + open-license fonts for captions/graphics (Montserrat, Noto incl. Devanagari),
# and Chromium for the designed looks (Puppeteer drives it; the person cut-out model ships in assets/models).
# The subject model for Character intros on cars and products (`npm run models:fetch`) is left out: it needs a
# worker with 16 GB or more, and without it intros cut out people only.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg chromium fonts-montserrat fonts-noto-core fontconfig ca-certificates tini \
  && rm -rf /var/lib/apt/lists/* \
  && fc-cache -f
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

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

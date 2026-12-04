# syntax=docker/dockerfile:1
# ── build ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

# Make V8 collect garbage earlier instead of growing the heap, so the build
# fits on a small server (about 1 GB). Only affects this build stage; the
# nginx image that is actually served never runs Node.
ENV NODE_OPTIONS=--max-old-space-size=512

# Dependencies first so editing content does not re-resolve them.
#   (no --omit=dev)   tsx and sharp, both dev-only, are needed a few lines
#                down to capture and compress the site previews. Nothing in
#                this stage reaches the final image regardless — only
#                .output/public is copied out below.
#   --ignore-scripts  our own postinstall is `nuxt prepare`, which cannot run
#                yet: nuxt.config.ts has not been copied. `nuxt generate`
#                prepares on its own further down.
COPY package.json package-lock.json ./
# The npm cache is kept between builds, so a changed lockfile only downloads
# what is new.
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

COPY . .

# `npm run generate` captures previews before prerendering (see the scripts in
# package.json), so previews can never go stale relative to the config: change
# a URL, rebuild, and that member's site is re-screenshotted automatically.
# Members whose URLs did not change are skipped without a network call, so
# rebuilds stay quick.
#
# Needs outbound network access for the screenshot service named in
# scripts/capture-previews.ts, and for @nuxt/fonts to download Inter and
# self-host it under /_fonts. A capture that fails is skipped rather than
# fatal — that panel falls back to its accent colour and retries next build.
#
# Two cache mounts survive between builds, which is what keeps `--build` fast
# and the screenshot service quiet:
#   public/previews  captured images, so only a changed URL is re-captured
#   .data            fonts already downloaded by @nuxt/fonts
# Both are build caches only; the finished site is copied out of .output below.
RUN --mount=type=cache,target=/app/public/previews \
    --mount=type=cache,target=/app/.data \
    npm run generate

# ── serve ───────────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/.output/public /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO /dev/null http://127.0.0.1/ || exit 1

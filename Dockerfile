# ── build ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

# Dependencies first so editing content does not re-resolve them.
#   (no --omit=dev)   tsx and sharp, both dev-only, are needed a few lines
#                down to capture and compress the site previews. Nothing in
#                this stage reaches the final image regardless — only
#                .output/public is copied out below.
#   --ignore-scripts  our own postinstall is `nuxt prepare`, which cannot run
#                yet: nuxt.config.ts has not been copied. `nuxt generate`
#                prepares on its own further down.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .

# Previews are captured HERE, from whatever member URLs are in app.config.ts
# at build time, so they can never go stale relative to the config: change a
# URL and rebuild, and the new site gets screenshotted automatically. A
# member whose capture fails (network hiccup, unreachable site) is skipped,
# not fatal — that panel falls back to its accent colour for this build and
# tries again on the next one. This step needs outbound network access to
# the screenshot service named in scripts/capture-previews.ts.
RUN npm run previews

# Needs network too: @nuxt/fonts downloads Inter and self-hosts it under
# /_fonts.
RUN npm run generate

# ── serve ───────────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/.output/public /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO /dev/null http://127.0.0.1/ || exit 1

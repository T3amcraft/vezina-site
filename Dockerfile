# ── build ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

# Dependencies first so editing content does not re-resolve them.
#   --omit=dev   sharp, puppeteer, vue-tsc and typescript are not needed to
#                render the site, and puppeteer would try to download a browser.
#   --ignore-scripts  our own postinstall is `nuxt prepare`, which cannot run
#                yet: nuxt.config.ts has not been copied. `nuxt generate`
#                prepares on its own further down.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY . .

# Needs network once: @nuxt/fonts downloads Inter and self-hosts it under
# /_fonts. Site previews are NOT captured here — they are committed under
# public/previews/, so the image build stays offline-ish and reproducible.
# Re-run `npm run previews` locally and rebuild when a member URL changes.
RUN npm run generate

# ── serve ───────────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/.output/public /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO /dev/null http://127.0.0.1/ || exit 1

# surname.example

A single page for the family: one solid colour panel per person, splitting the
window from edge to edge. Hovering a panel widens it and reveals what is on
that person's site, a link straight to it and a small mail button — while the
other names stay readable.

Nuxt 4 + Nuxt UI 4 + Tailwind 4, validated by zod and prerendered by Nitro into
plain static HTML. No server, no database, and no third-party requests from the
served page.

## The two files you edit

| File | Holds |
| --- | --- |
| [app/app.config.ts](app/app.config.ts) | **Facts** — surname, domain, and one block per person: name, URL, description, e-mail, panel colour |
| [app/utils/content.ts](app/utils/content.ts) | **Wording** — every visible string, with `{surname} {domain} {count} {sites} {year}` tokens |

Nothing else needs touching for day-to-day changes.

### Adding a fourth or fifth person

Copy one block in the `members` array of [app/app.config.ts](app/app.config.ts)
and change the fields. The panels divide the available space themselves, so
there is no count, no column setting and no template to update — verified at 1
and 5 panels as well as 3.

`accent` must be one of the colours in [app/utils/accents.ts](app/utils/accents.ts);
adding one is a single line. Keep to the 800/900 end of a Tailwind palette so
white text stays legible on it.

`email` is optional: leave it as `''` and that panel simply has no mail button.

## Commands

```bash
npm install
npm run dev              # http://localhost:3000
npm run previews         # capture a screenshot of each member's site
npm run validate:config  # check app.config.ts in a second, without building
npm run generate         # static site into .output/public
npm run typecheck
npx serve .output/public # or: python3 -m http.server -d .output/public
```

## Deploying

The build output is plain static files, so the simplest deployment is a copy:

```bash
npm run generate
rsync -av --delete .output/public/ you@server:/var/www/surname/
```

Point any web server at that directory and you are done — no runtime, no
container, nothing to keep alive.

### As a container

If you would rather it match the rest of your stack, the included
[Dockerfile](Dockerfile) builds the site and serves it from nginx (~104 MB
image). Either build on the server:

```bash
docker compose up -d --build      # listens on host port 8080
```

…or build locally and ship the image, which avoids needing the source or a
registry on the far end:

```bash
docker build -t surname-family-hub .
docker save surname-family-hub | gzip | ssh you@server 'gunzip | docker load'
ssh you@server 'docker run -d --name surname-web --restart unless-stopped \
  -p 8080:80 surname-family-hub'
```

Put it behind whatever reverse proxy already terminates TLS for your other
services. [docker/nginx.conf](docker/nginx.conf) sets the cache headers:
a year and `immutable` for the content-hashed `/_nuxt` and `/_fonts` assets,
seven days for `/previews`, and `no-cache` for the page itself so a rebuild
actually reaches people.

Two things to know about the image build: it needs network once, for the font
download, and it does **not** capture previews. Those are committed under
`public/previews/`, so run `npm run previews` locally and rebuild the image
when a member URL changes.

Remember `site.noindex` is `true` by default — the page will not be indexed
until you turn that off. The build needs network access once
to download the font; after that it is cached in `.data/`.

`npm run build` and `npm run generate` validate the config first, so a mistake
stops with the offending field named — for example
`family.members.0.accent: Invalid option: expected one of "teal"|…` — rather
than publishing a broken panel.

## Site previews

Each panel shows a picture of that person's actual website, tinted over their
accent colour. Capture them with:

```bash
npm run previews
```

That writes `public/previews/<id>.webp` and regenerates the manifest
`app/utils/previews.ts`. Re-run it whenever you change a URL, or when a site
has been redesigned. A member missing from the manifest simply keeps their
accent colour, so the page is always correct — previews are an enhancement,
never a requirement.

**Why not just embed the sites in an iframe.** Most sites refuse to be framed
(`X-Frame-Options`, `frame-ancestors`) — google.com among them, so the frame
would come up blank. Framing also pulls whole pages of someone else's scripts
and cookies into this one. Screenshots avoid all of that and work for any site.

**What leaves your machine.** `npm run previews` sends each member URL to the
screenshot service named at the top of
[scripts/capture-previews.ts](scripts/capture-previews.ts), which renders it and
returns a picture. That happens on your machine, at build time, only — never
from a visitor's browser. To avoid it entirely, point `SERVICE` at a
self-hosted shot service, or drop your own images into `public/previews/` using
the same filenames and list them in the manifest.

Captures are taken at a phone-width viewport on purpose: the panels are tall
and narrow, so a wide desktop screenshot would crop to a meaningless sliver.
They are compressed to WebP (roughly 350 KB down to 45 KB each) — they sit
dimmed under a scrim, so the quality loss does not show.

## How a panel opens

Three routes to the same state, so the page works on every input device:

- **Pointer:** the panel widens and its details fade in on hover. Pure CSS, so
  it works with JavaScript off. Tailwind's `hover:` variant is wrapped in
  `@media (hover: hover)`, so a touch screen never gets a stuck hover.
- **Keyboard:** tabbing to anything inside opens the panel via `focus-within`.
  Without that, focus would land on links nobody can see.
- **Click or tap:** sets `data-open` on the panel, which opens it at any width.
  This is what drives the accordion on small screens, and on a desktop it also
  lets you keep a panel open without holding the mouse still.

Below the `lg` breakpoint the panels stack into full-width rows that divide the
screen height, and tapping one opens it while collapsing the others. An opened
row grows past its share rather than clipping its text.

The width and fade transitions are dropped under
`prefers-reduced-motion: reduce`.

## Deliberate choices

- **No third-party requests from the served page.** The font is downloaded at
  build time and served from `/_fonts`; preview images are captured at build
  time and served from `/previews`; icons are compiled into the build from the
  local `@iconify-json/lucide` package with Nuxt Icon's API fallback switched
  off and inline `<svg>` output, so they are in the prerendered HTML and the
  page is complete with JavaScript off. The build itself does reach out — for
  the font and, if you run it, for the screenshots.
- **Very little UI kit, on purpose.** The design avoids pills, chips, tinted
  badges and card affordances, so it uses only `UApp` and `UIcon` from Nuxt UI
  — the module still supplies the icon and font pipelines and the Tailwind
  theme. Links are plain underlined text; the mail button is a squared-off
  outline button.
- **No theme toggle.** The page is a single deliberate look: solid dark panels
  with white text, so there is no light surface to switch and the colour mode
  is pinned in [nuxt.config.ts](nuxt.config.ts).
- **`noindex` is on by default.** A public page listing relatives and their
  e-mail addresses is personal data; it stays out of search results until you
  decide otherwise. There are no analytics, no cookies and no embeds.
- **Addresses are visible in the page source.** That is unavoidable for a
  `mailto:` link on a static page. Prefer addresses you are happy to publish.
- **The details shipped here are placeholders** (`Member A`,
  `membera@surname.example`). Replace them with real values locally.
- **The three URLs are currently real test sites** — wikipedia.org, github.com
  and google.com — so the preview capture could be verified end to end. Swap
  them, and their descriptions, back to your family's sites and re-run
  `npm run previews`.

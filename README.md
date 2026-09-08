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
npm run previews         # refresh previews whose URL changed (part of build)
npm run previews:force   # re-capture every preview, even unchanged ones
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

This is the path built for moving a whole family: copy the folder to the
server, edit `app/app.config.ts`, then

```bash
docker compose up -d --build      # listens on host port 8080
```

and it just works — building captures a preview of any member whose URL
changed, so previews can never go stale relative to the config. No Node
version to manage on that server either: the whole thing runs inside
`node:22-alpine`. A member whose capture fails is skipped rather than failing
the build — that panel falls back to its accent colour and retries next time.

[Dockerfile](Dockerfile) builds the site and serves it from nginx
(~104 MB image, ~45s to build; unchanged previews add about a second).

Building locally and shipping the image instead avoids needing the source or
a registry on the far end:

```bash
docker build -t surname-family-hub .
docker save surname-family-hub | gzip | ssh you@server 'gunzip | docker load'
ssh you@server 'docker run -d --name surname-web --restart unless-stopped \
  -p 8080:80 surname-family-hub'
```

— but note this builds from **your local** config, not the server's; to edit
on the server, build there with `docker compose up -d --build` instead.

Put it behind whatever reverse proxy already terminates TLS for your other
services. [docker/nginx.conf](docker/nginx.conf) sets the cache headers:
a year and `immutable` for the content-hashed `/_nuxt` and `/_fonts` assets,
seven days for `/previews`, and `no-cache` for the page itself so a rebuild
actually reaches people.

The image build needs outbound network access for the font download and for
capturing previews of any member whose URL changed. Both are also true of
`npm run generate` on the rsync path — see
[Site previews](#site-previews) below.

Remember `site.noindex` is `true` by default — the page will not be indexed
until you turn that off.

`npm run build` and `npm run generate` validate the config first, so a mistake
stops with the offending field named — for example
`family.members.0.accent: Invalid option: expected one of "teal"|…` — rather
than publishing a broken panel.

## Site previews

Each panel shows a picture of that person's actual website, tinted over their
accent colour.

**Editing a URL is all you need to do.** `npm run build`, `npm run generate`
and `docker compose up -d --build` all capture previews as part of building,
so an image can never lag behind the config. There is no second command to
remember — forgetting one was the whole reason this is wired in.

It stays cheap because it only fetches what changed. The manifest
`app/utils/previews.ts` records the URL each image came from, so a member
whose URL is untouched and whose file is still on disk is skipped with no
network call at all — a rebuild with nothing changed adds about a second.

Two things it cannot work out on its own:

```bash
npm run previews:force   # a site was redesigned at the same URL
npm run previews         # just refresh the images, without rebuilding
```

Captures are written to `public/previews/<id>.webp`. Images belonging to a
member you removed or renamed are deleted on the next run, so nothing stale
gets carried into a build.

A member with no image simply keeps their accent colour, so the page is
always correct — previews are an enhancement, never a requirement. That
fallback is also what you get when a capture fails: an unreachable site, a
network blip, or a page that comes back blank because it never finished
rendering (detected by measuring the image's variance, since a blank capture
is a perfectly uniform white). The build reports which member and why, and
retries on the next one. If the URL itself changed, a failed capture drops
the old image rather than showing the previous site's screenshot under the
new one.

**Why not just embed the sites in an iframe.** Most sites refuse to be framed
(`X-Frame-Options`, `frame-ancestors`) — google.com among them, so the frame
would come up blank. Framing also pulls whole pages of someone else's scripts
and cookies into this one. Screenshots avoid all of that and work for any site.

**What leaves your machine.** Each member URL is sent to the screenshot
service named at the top of
[scripts/capture-previews.ts](scripts/capture-previews.ts), which renders it
and returns a picture. That happens at build time only — on whichever machine
runs `npm run previews` or `docker build`, never from a visitor's browser. To
avoid it entirely, point `SERVICE` at a self-hosted shot service, or drop your
own images into `public/previews/` using the same filenames and list them in
the manifest.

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

/**
 * Captures a preview image of each member's website into public/previews/.
 *
 *   npm run previews                     only what changed
 *   npm run previews:force               re-capture everything
 *   npm run previews -- --only b         re-capture just member "b"
 *
 * app/app.config.ts IS THE ONLY INPUT. This reads the members straight out of
 * it, validated by the same zod schema the site uses, and there is nothing to
 * keep in sync by hand: app/utils/previews.ts is generated output listing
 * which images exist, and holds no URLs of its own.
 *
 * This runs as part of `npm run build` / `npm run generate`, so previews can
 * never lag behind the config: editing a URL is enough, there is no second
 * command to remember. It is cheap to run repeatedly — a member whose URL is
 * unchanged and whose image is still on disk is skipped without a network
 * call, so the usual case costs nothing.
 *
 * Use --force when a site has been redesigned at the same URL, which is the
 * one case the URL comparison cannot detect on its own.
 *
 * WHY NOT AN IFRAME
 * A live <iframe> of someone's site is not an option here: most sites refuse
 * to be framed (X-Frame-Options / frame-ancestors), and framing three sites
 * would pull three full pages of third-party scripts and cookies into this
 * page. So each site is captured once, at build time, and the image is served
 * from your own domain. Visitors only ever request /previews/<id>.<ext>.
 *
 * WHAT LEAVES YOUR MACHINE
 * Each member URL is sent to the screenshot service below, which renders it
 * and returns a picture — at build time only, never from a visitor's browser.
 * If you would rather nothing left at all, point SERVICE at a self-hosted
 * shot service, or drop your own images into public/previews/ by hand and
 * list them in the manifest.
 *
 * A member with no image simply keeps their accent colour, so a failed or
 * skipped capture degrades quietly rather than breaking the page.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { FamilyConfigSchema, formatIssues } from '../app/utils/schema'

/**
 * Captured at a narrow viewport on purpose: the panels are tall and thin, so a
 * wide desktop screenshot would be cropped down to a meaningless sliver. A
 * phone-width render is portrait, and the site stays recognisable.
 */
const SERVICE = (url: string) =>
  `https://image.thum.io/get/width/${WIDTH}/viewportWidth/560/crop/1200/noanimate/${url}`

const OUT_DIR = 'public/previews'
const MANIFEST = 'app/utils/previews.ts'
const TIMEOUT_MS = 45_000
const WIDTH = 700
/** Screenshots can come back several thousand pixels tall; keep the top. */
const MAX_HEIGHT = 1600
const QUALITY = 72
/**
 * A page that did not finish rendering comes back as a uniform white image,
 * which passes any size check (a blank PNG is still tens of KB) but shows up
 * as a blank white panel — worse than the accent colour it would otherwise
 * fall back to. Real captures measure a standard deviation of 12-35 per
 * channel; a blank one is exactly 0, so this threshold has plenty of room.
 */
const MIN_STDEV = 2
/** Only ever delete things that look like a capture. */
const IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg']

const args = process.argv.slice(2)
const force = args.includes('--force')
/** `--only <id>` re-captures that one member and leaves the rest alone. */
const onlyIndex = args.indexOf('--only')
const only = onlyIndex === -1 ? undefined : args[onlyIndex + 1]

/**
 * The screenshot service renders a page on first request and may answer with a
 * blank or placeholder image while it does. Asking again a few seconds later
 * usually returns the real thing, so a bad answer is retried before giving up.
 */
const ATTEMPTS = 3
const RETRY_DELAY_MS = 5_000

/**
 * A short fingerprint of the URL, which becomes part of the filename:
 * public/previews/<id>-<key>.webp.
 *
 * It does two jobs at once. Whether that exact file is on disk answers "is
 * this capture still current?", so changing one link re-captures only that
 * member and nothing is recorded anywhere to fall out of sync — in particular
 * your URLs are never copied into a generated file. And because a changed URL
 * produces a new filename, browsers and any CDN fetch the new image
 * immediately instead of serving the old one until their cache expires.
 */
function keyFor(url: string): string {
  return createHash('sha256').update(url).digest('hex').slice(0, 8)
}

/**
 * Compresses to WebP, which takes these from ~350 KB to ~45 KB. The images are
 * decorative — dimmed under a scrim — so the quality loss does not show. If
 * sharp is unavailable the raw capture is written instead, so the script still
 * works, just with heavier files.
 */
async function optimise(bytes: Buffer): Promise<{ data: Buffer, extension: string } | { error: string }> {
  let sharp: typeof import('sharp')
  try {
    sharp = (await import('sharp')).default
  }
  catch {
    // No sharp: write the raw capture rather than nothing. Heavier files, and
    // the blank-page check below is skipped.
    return { data: bytes, extension: 'png' }
  }

  const image = sharp(bytes)
  const { height = 0 } = await image.metadata()

  const stats = await image.stats()
  if (Math.max(...stats.channels.map(channel => channel.stdev)) < MIN_STDEV) {
    return { error: 'came back blank — the page probably did not finish rendering' }
  }

  const pipeline = image.resize({ width: WIDTH, withoutEnlargement: true })
  if (height > MAX_HEIGHT) {
    pipeline.extract({ left: 0, top: 0, width: WIDTH, height: MAX_HEIGHT })
  }
  return { data: await pipeline.webp({ quality: QUALITY }).toBuffer(), extension: 'webp' }
}

/** Fetches one screenshot, or explains why it could not. */
async function captureOnce(url: string): Promise<{ data: Buffer, extension: string } | { error: string }> {
  try {
    const response = await fetch(SERVICE(url), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const type = response.headers.get('content-type') ?? ''

    if (!response.ok || !type.startsWith('image/')) {
      return { error: `HTTP ${response.status}, content-type "${type}"` }
    }

    const bytes = Buffer.from(await response.arrayBuffer())
    // A service warming up its cache can answer with a tiny placeholder,
    // which would look like a broken panel.
    if (bytes.length < 5_000) {
      return { error: `only ${bytes.length} bytes — likely a placeholder` }
    }

    return await optimise(bytes)
  }
  catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

/** The most recently written image for a member, whatever URL it was taken of. */
async function newestImageFor(id: string): Promise<string | undefined> {
  const candidates = (await readdir(OUT_DIR)).filter(name =>
    name.startsWith(`${id}-`) && IMAGE_EXTENSIONS.includes(name.split('.').pop()?.toLowerCase() ?? ''))
  const dated = await Promise.all(candidates.map(async name => ({
    name,
    modified: (await stat(`${OUT_DIR}/${name}`)).mtimeMs,
  })))
  dated.sort((a, b) => b.modified - a.modified)
  return dated[0] && `/previews/${dated[0].name}`
}

/** `captureOnce`, asked again after a pause when the answer was unusable. */
async function capture(url: string): Promise<{ data: Buffer, extension: string } | { error: string }> {
  let result = await captureOnce(url)
  for (let attempt = 2; attempt <= ATTEMPTS && 'error' in result; attempt++) {
    await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
    result = await captureOnce(url)
  }
  return result
}

// ── read the config ─────────────────────────────────────────────────────────
// app.config.ts calls Nuxt's global defineAppConfig(), so shim it to import
// the file outside of the Nuxt build.
;(globalThis as unknown as Record<string, unknown>).defineAppConfig = (config: unknown) => config

const appConfig = (await import('../app/app.config')).default as { family?: unknown }
const parsed = FamilyConfigSchema.safeParse(appConfig.family)

if (!parsed.success) {
  console.error(`\n✖ Invalid family config in app/app.config.ts:\n${formatIssues(parsed.error)}\n`)
  process.exit(1)
}

if (only && !parsed.data.members.some(member => member.id === only)) {
  console.error(`\n✖ --only ${only}: no member with that id in app/app.config.ts\n`)
  process.exit(1)
}

await mkdir(OUT_DIR, { recursive: true })

// ── capture what changed ────────────────────────────────────────────────────
const manifest: Record<string, string> = {}
const failures: Array<{ id: string, reason: string }> = []
let captured = 0
let reused = 0

for (const member of parsed.data.members) {
  const base = `${member.id}-${keyFor(member.url)}`

  // An image already named for this member and URL is the whole check: no
  // network call, and nothing to keep in sync. This is what makes changing
  // one link cost exactly one capture.
  const existing = IMAGE_EXTENSIONS
    .map(extension => `/previews/${base}.${extension}`)
    .find(src => existsSync(`public${src}`))

  const wanted = force || only === member.id
  if (existing && !wanted) {
    // Under --only, say nothing about the members that were not asked for.
    manifest[member.id] = existing
    reused++
    if (!only) console.log(`  ${member.id}  unchanged, kept`)
    continue
  }

  // Under --only, a member that was not asked for and has no image is left
  // without one rather than captured as a side effect.
  if (only && !wanted) continue

  process.stdout.write(`  ${member.id}  ${member.url} … `)
  const result = await capture(member.url)

  if ('error' in result) {
    console.log('failed')
    failures.push({ id: member.id, reason: result.error })

    // Keep whatever image this member already had rather than none: first the
    // one taken of this same URL, otherwise the newest one from an earlier
    // URL. The latter can show their previous site until a capture succeeds,
    // which beats a bare accent colour. The failure is still reported below.
    const fallback = existing ?? await newestImageFor(member.id)
    if (fallback) {
      manifest[member.id] = fallback
      reused++
    }
    continue
  }

  const src = `/previews/${base}.${result.extension}`
  await writeFile(`public${src}`, result.data)
  manifest[member.id] = src
  captured++
  console.log(`${(result.data.length / 1024).toFixed(0)} KB ${result.extension}`)
}

// ── drop images no longer referenced ────────────────────────────────────────
// A removed member, a renamed id, or an extension that changed (png -> webp)
// would otherwise leave a file behind to be copied into every future build.
const keep = new Set(Object.values(manifest).map(src => src.replace('/previews/', '')))
const removed: string[] = []

for (const name of await readdir(OUT_DIR)) {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (!IMAGE_EXTENSIONS.includes(extension) || keep.has(name)) continue
  await unlink(`${OUT_DIR}/${name}`)
  removed.push(name)
}

// ── write the manifest ──────────────────────────────────────────────────────
const entries = Object.entries(manifest)
const body = entries.length
  ? entries.map(([id, src]) => `  '${id}': '${src}',`).join('\n')
  : '  // none captured yet — run `npm run previews`'

await writeFile(MANIFEST, `/**
 * GENERATED — do not edit by hand, and do not add anything here.
 *
 * app/app.config.ts is the only file that describes your family. This is just
 * a list of which preview images exist on disk, rewritten by
 * \`npm run previews\`, which every build runs. It is git-ignored: it is
 * build output, so building on a server never leaves the checkout dirty and
 * \`git pull\` always applies cleanly.
 *
 * The suffix on each filename is a fingerprint of the URL that image was taken
 * of. That is how a rebuild knows a member's link is untouched and their
 * capture can be left alone, and it means a changed link produces a new
 * filename that browsers fetch straight away rather than serving the old
 * image from cache.
 *
 * A member missing from this map keeps their accent colour instead, so the
 * page is correct whether or not previews have been captured.
 */
export const PREVIEWS: Record<string, string> = {
${body}
}
`)

console.log(`\n✔ ${captured} captured, ${reused} unchanged${removed.length ? `, ${removed.length} removed` : ''} — manifest at ${MANIFEST}`)
for (const name of removed) {
  console.log(`  - removed ${OUT_DIR}/${name} (no longer referenced)`)
}
for (const failure of failures) {
  console.log(`  ! ${failure.id}: ${failure.reason} — ${manifest[failure.id] ? 'keeping its previous image' : 'panel keeps its accent colour'}`)
}

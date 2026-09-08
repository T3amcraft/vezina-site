/**
 * Captures a preview image of each member's website into public/previews/ and
 * writes the manifest at app/utils/previews.ts.
 *
 *   npm run previews           only what changed
 *   npm run previews:force     re-capture everything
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
import { existsSync } from 'node:fs'
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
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

const force = process.argv.includes('--force')

/** What a previous run captured, used to skip URLs that have not changed. */
interface PreviewEntry {
  src: string
  url: string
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
async function capture(url: string): Promise<{ data: Buffer, extension: string } | { error: string }> {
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

// What the last run left behind. Missing or unreadable is fine — it just means
// everything gets captured.
let previous: Record<string, PreviewEntry> = {}
if (!force) {
  try {
    previous = (await import('../app/utils/previews')).PREVIEWS
  }
  catch {
    previous = {}
  }
}

await mkdir(OUT_DIR, { recursive: true })

// ── capture what changed ────────────────────────────────────────────────────
const manifest: Record<string, PreviewEntry> = {}
const failures: Array<{ id: string, reason: string }> = []
let captured = 0
let reused = 0

for (const member of parsed.data.members) {
  const prior = previous[member.id]
  const unchanged = prior?.url === member.url && existsSync(`public${prior.src}`)

  if (unchanged) {
    manifest[member.id] = prior
    reused++
    console.log(`  ${member.id}  unchanged, kept`)
    continue
  }

  process.stdout.write(`  ${member.id}  ${member.url} … `)
  const result = await capture(member.url)

  if ('error' in result) {
    console.log('failed')
    failures.push({ id: member.id, reason: result.error })

    // Keep the old image only if it still belongs to this URL. If the URL
    // changed, showing the previous site's screenshot under the new one would
    // be worse than showing no image at all.
    if (prior && prior.url === member.url && existsSync(`public${prior.src}`)) {
      manifest[member.id] = prior
      reused++
    }
    continue
  }

  const src = `/previews/${member.id}.${result.extension}`
  await writeFile(`public${src}`, result.data)
  manifest[member.id] = { src, url: member.url }
  captured++
  console.log(`${(result.data.length / 1024).toFixed(0)} KB ${result.extension}`)
}

// ── drop images no longer referenced ────────────────────────────────────────
// A removed member, a renamed id, or an extension that changed (png -> webp)
// would otherwise leave a file behind to be copied into every future build.
const keep = new Set(Object.values(manifest).map(entry => entry.src.replace('/previews/', '')))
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
  ? entries.map(([id, entry]) => `  '${id}': { src: '${entry.src}', url: '${entry.url}' },`).join('\n')
  : '  // none captured yet — run `npm run previews`'

await writeFile(MANIFEST, `/**
 * GENERATED by \`npm run previews\` — do not edit by hand.
 *
 * Maps a member id to a self-hosted preview image of their website. The url is
 * recorded so a later run can tell which captures are still current and skip
 * them; \`npm run previews:force\` re-captures regardless.
 *
 * A member missing from this map keeps their accent colour instead, so the
 * page is correct whether or not previews have been captured.
 */
export const PREVIEWS: Record<string, { src: string, url: string }> = {
${body}
}
`)

console.log(`\n✔ ${captured} captured, ${reused} unchanged${removed.length ? `, ${removed.length} removed` : ''} — manifest at ${MANIFEST}`)
for (const name of removed) {
  console.log(`  - removed ${OUT_DIR}/${name} (no longer referenced)`)
}
for (const failure of failures) {
  console.log(`  ! ${failure.id}: ${failure.reason} — panel keeps its accent colour`)
}

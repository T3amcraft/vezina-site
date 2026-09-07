/**
 * Pre-flight check for app/app.config.ts — the same zod schema the page uses,
 * runnable in a second without a full build:
 *
 *   npm run validate:config
 *
 * The build enforces this too (see nitro.prerender.failOnError in
 * nuxt.config.ts); this is just the fast feedback loop while editing.
 */
import { FamilyConfigSchema, formatIssues } from '../app/utils/schema'

// app.config.ts calls Nuxt's global defineAppConfig(), so shim it to import
// the file outside of the Nuxt build.
;(globalThis as unknown as Record<string, unknown>).defineAppConfig = (config: unknown) => config

const appConfig = (await import('../app/app.config')).default as { family?: unknown }
const parsed = FamilyConfigSchema.safeParse(appConfig.family)

if (!parsed.success) {
  console.error(`\n✖ Invalid family config in app/app.config.ts:\n${formatIssues(parsed.error)}\n`)
  process.exit(1)
}

const { members, site } = parsed.data
const withMail = members.filter(member => member.email !== '').length
console.log(
  `✔ app/app.config.ts is valid — ${members.length} panel(s), `
  + `${withMail} with a mail button, surname ${site.surname}.`,
)

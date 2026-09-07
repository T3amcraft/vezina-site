import { FamilyConfigSchema, formatIssues, type FamilyConfig, type Member } from '~/utils/schema'
import { content, fill } from '~/utils/content'

/**
 * The single read path for everything in app/app.config.ts.
 *
 * The config is validated on every render: in dev that surfaces a mistake
 * immediately, and during a build the throw stops the prerender. The npm
 * scripts also validate up front, which is where the readable message comes
 * from — production SSR sanitises thrown errors down to "500 Server Error".
 */
export function useFamily() {
  const appConfig = useAppConfig()

  const config = computed<FamilyConfig>(() => {
    const parsed = FamilyConfigSchema.safeParse(appConfig.family)
    if (!parsed.success) {
      const message = `\nInvalid family config in app/app.config.ts:\n${formatIssues(parsed.error)}\n`
      console.error(message)
      throw new Error(message)
    }
    return parsed.data
  })

  const site = computed(() => config.value.site)
  const members = computed<Member[]>(() => config.value.members)
  const count = computed(() => members.value.length)

  /** Reads correctly at any count: '1 website' / '3 websites'. */
  const sites = computed(() => `${count.value} ${count.value === 1 ? 'website' : 'websites'}`)

  // Resolved at prerender time and carried in the payload, so the client never
  // recomputes it into a hydration mismatch across a new year.
  const year = useState('build-year', () => new Date().getFullYear())

  /** Substitutes {surname} {domain} {count} {sites} {year} plus anything extra. */
  function text(template: string, extra: Record<string, string | number> = {}): string {
    return fill(template, {
      surname: site.value.surname,
      domain: site.value.domain,
      count: count.value,
      sites: sites.value,
      year: year.value,
      ...extra,
    })
  }

  return { config, site, members, count, sites, text, content }
}

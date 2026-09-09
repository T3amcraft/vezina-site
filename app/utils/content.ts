/**
 * ══ WORDING ═════════════════════════════════════════════════════════════════
 * Every visible string on the site. Edit freely; none of it affects layout,
 * and nothing personal belongs here. Your family itself — surname, addresses,
 * the list of websites — is described entirely in app/app.config.ts.
 *
 * Tokens, substituted by `fill()`:
 *   {surname} {domain} {count} {sites} {year}
 *   {sites} reads as '1 website' or '3 websites', so copy stays grammatical
 * plus, inside a panel: {name} {host} {email}
 * ════════════════════════════════════════════════════════════════════════════
 */
export const content = {
  meta: {
    title: '{surname}',
    description: 'The websites of the {surname} family: {sites}, one address.',
  },

  /** Top left, over the panels. */
  wordmark: '{surname}',

  panel: {
    /** The member's name is the link, so this is its accessible name. */
    visitAria: 'Visit {name}’s website at {host} — opens in a new tab',
    email: 'E-mail',
    emailAria: 'E-mail {name} at {email}',
    /** Only used by the accordion on small screens. */
    expand: 'Show what is on {name}’s site',
    collapse: 'Hide what is on {name}’s site',
  },

  empty: {
    title: 'No websites listed yet',
    description: 'Add an entry to the members array in app/app.config.ts.',
  },
}

/**
 * Replaces {tokens} in a string. An unknown token is left visible on purpose,
 * so a typo shows up on the page instead of turning into an empty gap.
 */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match))
}

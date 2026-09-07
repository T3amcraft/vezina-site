import { z } from 'zod'
import { ACCENT_NAMES } from './accents'

/**
 * ── VALIDATION ──────────────────────────────────────────────────────────────
 * Guards app/app.config.ts. `npm run build` and `npm run generate` run this
 * first (see package.json), so a mistake stops the build with the offending
 * field named instead of publishing a broken panel. useFamily() parses it
 * again at render time as a second line of defence and for dev feedback.
 */

const httpUrl = z
  .url()
  .refine(value => /^https?:\/\//i.test(value), 'must start with http:// or https://')

export const MemberSchema = z.object({
  /** Stable key, used for the panel's DOM ids. */
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase letters, digits and dashes only'),
  name: z.string().min(1, 'must not be empty'),
  url: httpUrl,
  /** Shown when the panel opens. A couple of sentences reads best. */
  description: z.string().min(1, 'must not be empty').max(320, 'keep it under 320 characters'),
  /** Optional: omit and the panel simply has no mail button. */
  email: z.union([z.literal(''), z.email('must be an e-mail address, or empty for no mail button')]).default(''),
  accent: z.enum(ACCENT_NAMES),
})

export const SiteSchema = z.object({
  surname: z.string().min(1, 'must not be empty'),
  /** Not shown on the page; used in the meta description. */
  domain: z.string().regex(/^[a-z0-9]([a-z0-9-]*\.)+[a-z]{2,}$/i, 'must look like a bare domain, e.g. surname.example'),
  noindex: z.boolean().default(true),
})

export const FamilyConfigSchema = z.object({
  site: SiteSchema,
  members: z.array(MemberSchema).superRefine((members, ctx) => {
    const seen = new Map<string, number>()
    members.forEach((member, index) => {
      const first = seen.get(member.id)
      if (first !== undefined) {
        ctx.addIssue({
          code: 'custom',
          message: `duplicate id "${member.id}" — already used by members[${first}]`,
          path: [index, 'id'],
        })
        return
      }
      seen.set(member.id, index)
    })
  }),
})

export type Member = z.output<typeof MemberSchema>
export type Site = z.output<typeof SiteSchema>
export type FamilyConfig = z.output<typeof FamilyConfigSchema>

/** Turns a ZodError into a readable, path-prefixed list for the build log. */
export function formatIssues(error: z.ZodError, prefix = 'family'): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length ? `${prefix}.${issue.path.join('.')}` : prefix
      return `  • ${path}: ${issue.message}`
    })
    .join('\n')
}

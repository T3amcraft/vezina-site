/**
 * ── ICON ALLOWLIST ──────────────────────────────────────────────────────────
 * The handful of icons the page uses, in Nuxt UI component form.
 *
 * nuxt.config.ts feeds this array to `icon.clientBundle.icons`, so every SVG
 * is compiled into the build and none is ever fetched from the Iconify API at
 * runtime. Together with `fallbackToApi: false` that is what keeps the served
 * page free of third-party requests.
 *
 * No icon name comes from app.config.ts any more — these are layout chrome.
 */
export const BUNDLED_ICONS = [
  'i-lucide-arrow-up-right',
  'i-lucide-mail',
  'i-lucide-chevron-down',
] as const

export type BundledIcon = (typeof BUNDLED_ICONS)[number]

/** `i-lucide-mail` -> `lucide:mail`, the form Nuxt Icon's bundler expects. */
export function toIconifyName(icon: string): string {
  return icon.replace(/^i-lucide-/, 'lucide:')
}

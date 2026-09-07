/**
 * ── PANEL COLOURS ───────────────────────────────────────────────────────────
 * One solid colour per member, filling their whole panel edge to edge.
 *
 * Each is stored as a COMPLETE, LITERAL class string. This is load-bearing:
 * Tailwind finds classes by scanning source text, so an interpolated
 * `bg-${accent}-800` would be purged from the stylesheet and the panel would
 * render colourless. Add whole strings here rather than building names.
 *
 * All shades are dark enough to carry white text at AA contrast. If you add
 * one, keep to the 800/900 end of a palette for the same reason.
 */
export const ACCENT_NAMES = ['teal', 'indigo', 'stone', 'rose', 'emerald', 'sky', 'amber', 'violet'] as const

export type Accent = (typeof ACCENT_NAMES)[number]

export const ACCENTS: Record<Accent, string> = {
  teal: 'bg-teal-800',
  indigo: 'bg-indigo-900',
  stone: 'bg-stone-800',
  rose: 'bg-rose-900',
  emerald: 'bg-emerald-900',
  sky: 'bg-sky-900',
  amber: 'bg-amber-800',
  violet: 'bg-violet-900',
}

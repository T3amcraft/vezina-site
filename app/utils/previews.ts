/**
 * GENERATED — do not edit by hand, and do not add anything here.
 *
 * app/app.config.ts is the only file that describes your family. This is just
 * a list of which preview images exist on disk, rewritten by
 * `npm run previews`, which every build runs.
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
  'a': '/previews/a-1868061f.webp',
  'b': '/previews/b-1467931a.webp',
  'c': '/previews/c-ac6bb669.webp',
}

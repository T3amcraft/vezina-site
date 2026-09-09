export default defineAppConfig({
  // Nuxt UI builds its --ui-color-* variables from this. Without it the whole
  // neutral palette is undefined, which silently breaks every bg-neutral-*
  // and the page background along with it. `neutral` is the grey the chrome
  // uses; `primary` is only used by Nuxt UI's own components here.
  ui: {
    colors: {
      primary: 'teal',
      neutral: 'zinc',
    },
  },

  /**
   * ══ FACTS ═════════════════════════════════════════════════════════════════
   * THE ONLY FILE THAT DESCRIBES YOUR FAMILY. Everything else is derived from
   * what is written here, previews included — app/utils/previews.ts is
   * generated output, not a second place to keep URLs. Site wording (headings,
   * button labels) lives in app/utils/content.ts and holds no personal
   * details.
   *
   * Everything is checked by zod before the site builds, so a typo here stops
   * `npm run generate` with the exact field named — it never publishes a
   * broken panel. The details below are deliberately fictional placeholders;
   * replace them with your own locally.
   * ══════════════════════════════════════════════════════════════════════════
   */
  family: {
    site: {
      surname: 'Surname',

      // Not shown anywhere on the page — only in the meta description.
      domain: 'surname.example',

      // true -> <meta name="robots" content="noindex"> so the page stays out
      // of search results. Sensible for a page that lists relatives and their
      // e-mail addresses. Set to false only when you want it found.
      noindex: true,
    },

    /**
     * ── THE PANELS ──────────────────────────────────────────────────────────
     * One panel per person, splitting the window from edge to edge in the
     * order written here. Hovering one widens it and reveals the description,
     * a link to the site and a mail button; the other names stay readable.
     *
     * TO ADD A FOURTH OR FIFTH: copy a block, paste it, change the fields.
     * The panels divide the width themselves — there is no count to update.
     *
     *   id          stable key, lowercase; used for the panel's DOM ids
     *   name        shown down the edge of the panel
     *   url         their website, http:// or https://
     *   description a couple of sentences, revealed when the panel opens
     *   email       address for the mail button; '' for no button
     *   accent      panel colour: teal indigo stone rose emerald sky amber violet
     */
    // ⚠ TEMPORARY TEST DATA: the three `url` values below point at real public
    //   websites (wikipedia.org, github.com, google.com) so that
    //   `npm run previews` has something it can actually photograph. Swap them
    //   back to your family's sites — and rewrite the descriptions — when you
    //   are done looking at it, then run `npm run previews` again.
    members: [
      {
        id: 'a',
        name: 'Member A',
        url: 'https://www.wikipedia.org',
        description: 'A test URL while the preview capture is being checked — swap this back to their own site, along with this description.',
        email: 'membera@surname.example',
        accent: 'teal',
      },
      {
        id: 'b',
        name: 'Member B',
        url: 'https://youtube.com',
        description: 'A test URL while the preview capture is being checked — swap this back to their own site, along with this description.',
        email: 'memberb@surname.example',
        accent: 'stone',
      },
      {
        id: 'c',
        name: 'Member C',
        url: 'https://www.google.com',
        description: 'A test URL while the preview capture is being checked — swap this back to their own site, along with this description.',
        email: 'memberc@surname.example',
        accent: 'indigo',
      },
      // ← paste a fourth block here
    ],
  },
})

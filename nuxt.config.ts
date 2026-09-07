import { BUNDLED_ICONS, toIconifyName } from './app/utils/icons'

export default defineNuxtConfig({
  modules: ['@nuxt/ui'],

  css: ['~/assets/css/main.css'],

  compatibilityDate: '2026-09-01',

  // Keeps the built output free of sourcemaps, which would otherwise embed
  // dependency URLs and muddy the "no third-party references" check.
  sourcemap: { client: false, server: false },

  // The page is a single deliberate look — solid dark panels — so there is no
  // theme to switch and no toggle in the design. Pinning the mode keeps any
  // Nuxt UI defaults consistent and avoids a flash on load.
  colorMode: { preference: 'dark', fallback: 'dark' },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
    },
  },

  /**
   * Icons are compiled into the build from the locally installed
   * @iconify-json/lucide package. This matters: for a prerendered site an
   * icon name that is not bundled would be fetched from the Iconify API in
   * the visitor's browser.
   */
  icon: {
    // Never reach for api.iconify.design, not even as a fallback: an icon
    // either comes from the local bundle or does not render, so the page
    // cannot make a third-party request behind your back.
    fallbackToApi: false,
    // Inline <svg> rather than the default CSS mode, so every icon is present
    // in the prerendered HTML and the page is complete with JavaScript off.
    mode: 'svg',
    serverBundle: 'local',
    clientBundle: {
      icons: BUNDLED_ICONS.map(toIconifyName),
      scan: true,
      sizeLimitKb: 512,
    },
  },

  // Downloaded and self-hosted at build time; mirrors the @theme block in
  // app/assets/css/main.css. Needs network access on the build machine once,
  // then caches in .data/.
  fonts: {
    families: [
      { name: 'Inter', provider: 'google', weights: [400, 500, 600], styles: ['normal'] },
    ],
  },

  nitro: {
    prerender: {
      routes: ['/'],
      crawlLinks: false,
      // An invalid app.config.ts throws while rendering, and this turns that
      // throw into a failed build rather than a broken page.
      failOnError: true,
    },
  },
})

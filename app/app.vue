<script setup lang="ts">
const { site, text, content } = useFamily()

useHead(() => ({
  title: text(content.meta.title),
  meta: [
    { name: 'description', content: text(content.meta.description) },
    { name: 'theme-color', content: '#0a0a0a' },
    // Kept out of search results by default: this page lists relatives and
    // their e-mail addresses. Flip `site.noindex` in app/app.config.ts.
    ...(site.value.noindex ? [{ name: 'robots', content: 'noindex, nofollow' }] : []),
  ],
}))
</script>

<template>
  <UApp>
    <NuxtPage />
  </UApp>
</template>

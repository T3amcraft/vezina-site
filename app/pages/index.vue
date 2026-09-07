<script setup lang="ts">
const { members, text, content } = useFamily()

/**
 * Which panel is held open by a click or tap. Null means none: on a desktop
 * the panels then follow the pointer, and on a phone every row is collapsed.
 */
const openId = ref<string | null>(null)

function toggle(id: string) {
  openId.value = openId.value === id ? null : id
}
</script>

<template>
  <div class="bg-zinc-950 text-white">
    <!-- Centred at the top. On a desktop it sits over the panels so the
         colour reaches every edge; on a phone it is a normal row above them,
         so it cannot cover the first panel's name. Not interactive, so it
         must not swallow hover. -->
    <header class="relative z-20 px-5 py-6 text-center lg:pointer-events-none lg:fixed lg:inset-x-0 lg:top-0 lg:py-9">
      <p class="wordmark-enter text-3xl font-semibold uppercase leading-none tracking-[0.2em] text-white sm:text-4xl lg:text-5xl">
        {{ text(content.wordmark) }}
      </p>
    </header>

    <!-- The height lives here, as an explicit value. Nothing inside uses a
         percentage height: a chain of flex-1 under a parent that only has a
         min-height has no definite height on the first layout pass, and any
         `height: 100%` inside it collapses to zero. -->
    <main
      v-if="members.length"
      class="flex min-h-[calc(100dvh-6rem)] flex-col lg:h-dvh lg:min-h-dvh lg:flex-row"
    >
      <MemberPanel
        v-for="(member, index) in members"
        :key="member.id"
        :member="member"
        :index="index"
        :open="openId === member.id"
        @toggle="toggle(member.id)"
      />
    </main>

    <div v-else class="px-5 py-24">
      <h1 class="text-lg font-semibold">{{ content.empty.title }}</h1>
      <p class="mt-2 text-sm text-white/70">{{ content.empty.description }}</p>
    </div>
  </div>
</template>

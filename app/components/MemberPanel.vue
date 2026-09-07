<script setup lang="ts">
import { ACCENTS } from '~/utils/accents'
import { content, fill } from '~/utils/content'
import { PREVIEWS } from '~/utils/previews'
import type { Member } from '~/utils/schema'

/**
 * One member's panel: a solid colour column with their name across the bottom
 * and the details fading in above it.
 *
 * How it opens, and why it is done this way:
 *  - On a pointer device the panel widens and its details fade in on hover.
 *    That is pure CSS, so it works with JavaScript off. Tailwind's `hover:`
 *    variant is wrapped in `@media (hover: hover)`, so touch screens never
 *    get a stuck hover state.
 *  - Tabbing to anything inside also opens it, via `focus-within` — otherwise
 *    a keyboard would move focus to links nobody can see.
 *  - Clicking or tapping the name sets `data-open`, which opens the panel at
 *    any width. That drives the accordion on small screens, and on a desktop
 *    it doubles as a way to keep a panel open without holding the mouse still.
 *
 * The reveal rules key off `data-open` rather than a plain class because the
 * attribute selector outranks the base `lg:opacity-0`, so the outcome does not
 * depend on the order Tailwind happens to emit the two rules in.
 *
 * Nothing here uses a percentage height: the name and details sit in normal
 * flow, anchored to the bottom with `mt-auto`. Space for the details is
 * reserved whether or not they are showing, so a panel's name never moves and
 * the names stay level across panels of differing description lengths.
 */
const props = defineProps<{
  member: Member
  index: number
  open: boolean
}>()

defineEmits<{ toggle: [] }>()

const panelId = computed(() => `panel-${props.member.id}`)
const host = computed(() => props.member.url.replace(/^https?:\/\//i, '').replace(/\/+$/, ''))
/** Self-hosted screenshot, captured by `npm run previews`. Undefined is fine:
 *  the panel then shows its accent colour alone. */
const preview = computed(() => PREVIEWS[props.member.id])

const visitAria = computed(() => fill(content.panel.visitAria, {
  name: props.member.name,
  host: host.value,
}))
const emailAria = computed(() => fill(content.panel.emailAria, {
  name: props.member.name,
  email: props.member.email,
}))
const toggleAria = computed(() => fill(
  props.open ? content.panel.collapse : content.panel.expand,
  { name: props.member.name },
))
</script>

<template>
  <!-- `@container` makes the panel itself the thing media-style rules measure,
       so the name turns vertical when THIS panel is narrow — which depends on
       how many members there are, not on the size of the window. -->
  <article
    :data-open="open ? '' : undefined"
    :style="{ '--panel-index': index }"
    :class="[
      ACCENTS[member.accent],
      index > 0 ? 'border-t border-white/15 lg:border-t-0 lg:border-l' : '',
    ]"
    class="@container panel-enter group relative flex min-h-40 flex-1 flex-col overflow-hidden lg:min-h-dvh lg:transition-[flex-grow,opacity] lg:duration-500 lg:ease-out lg:hover:grow-[2] lg:focus-within:grow-[2] lg:data-[open]:grow-[2] lg:motion-reduce:transition-none"
  >
    <!-- A picture of the site itself, captured at build time and served from
         this domain. It sits over the accent colour, which stays as the tint
         behind it and as the fallback when there is no image. -->
    <img
      v-if="preview"
      :src="preview"
      alt=""
      aria-hidden="true"
      decoding="async"
      class="pointer-events-none absolute inset-0 size-full object-cover object-top opacity-40 saturate-50 transition-all duration-700 ease-out group-hover:scale-[1.04] group-hover:opacity-70 group-hover:saturate-100 motion-reduce:transition-none"
    >

    <!-- Texture, then a scrim. The scrim does real work: most sites screenshot
         as a bright white page, and white text needs something to sit on. It
         is heaviest at the bottom, where the name and details are. -->
    <div class="panel-texture pointer-events-none absolute inset-0" aria-hidden="true" />
    <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/40" aria-hidden="true" />

    <!-- Name and details. `flex-col-reverse` on a desktop puts the details
         above the name while keeping the name first in the DOM, so the reading
         and tab order stay sensible. -->
    <div class="relative z-10 flex flex-col gap-4 px-5 pb-6 pt-7 lg:mt-auto lg:pt-0 lg:flex-col-reverse lg:justify-start lg:gap-7 lg:px-7 lg:pb-9">
      <div class="flex w-full items-end justify-between gap-4">
        <!-- The name IS the link to the site. The chevron beside it is a
             separate control rather than a nested one: a button inside a link
             is invalid, and on a phone the two need to do different things —
             tap the name to leave, tap the chevron to read more first. -->
        <a
          :href="member.url"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="visitAria"
          class="flex min-w-0 flex-col items-start gap-4"
        >
          <!-- Kicker rule, widening on hover to the width of the mail button:
               the one bit of movement that says a panel is live before
               anything has faded in. -->
          <span
            class="block h-px w-8 bg-white/45 transition-all duration-500 ease-out group-hover:w-25 group-hover:bg-white/80 motion-reduce:transition-none @max-[15rem]:hidden"
            aria-hidden="true"
          />

          <span class="flex items-start gap-2.5">
            <!-- Horizontal by default; turns vertical only when the panel gets
                 too narrow to read it across. -->
            <span
              class="text-balance text-2xl font-semibold uppercase leading-[1.05] tracking-[0.06em] text-white lg:text-3xl @max-[15rem]:whitespace-nowrap @max-[15rem]:rotate-180 @max-[15rem]:text-xl @max-[15rem]:tracking-[0.18em] @max-[15rem]:[writing-mode:vertical-rl]"
            >{{ member.name }}</span>

            <!-- Hidden in a vertical-name panel, where it would sit at an odd
                 angle to the text. -->
            <UIcon
              name="i-lucide-arrow-up-right"
              class="mt-0.5 size-5 shrink-0 text-white/65 transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-white motion-reduce:transition-none lg:mt-1 lg:size-6 @max-[15rem]:hidden"
            />
          </span>
        </a>

        <button
          type="button"
          :aria-expanded="open"
          :aria-controls="panelId"
          :aria-label="toggleAria"
          class="-me-2 shrink-0 p-2 lg:hidden"
          @click="$emit('toggle')"
        >
          <UIcon
            name="i-lucide-chevron-down"
            class="size-5 text-white/70 transition-transform"
            :class="open ? 'rotate-180' : ''"
          />
        </button>
      </div>

      <!-- Fades in above the name. Hidden outright on a phone until the row is
           opened, and in a panel too narrow to hold it — hovering such a panel
           widens it past the threshold, which is what brings this back. -->
      <div
        :id="panelId"
        class="hidden group-data-[open]:block lg:block lg:translate-y-3 lg:opacity-0 lg:transition-all lg:duration-500 lg:ease-out lg:pointer-events-none lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 lg:group-focus-within:pointer-events-auto lg:group-data-[open]:translate-y-0 lg:group-data-[open]:opacity-100 lg:group-data-[open]:pointer-events-auto lg:motion-reduce:transition-none @max-[15rem]:hidden"
      >
        <p class="max-w-md text-sm leading-relaxed text-white/85">{{ member.description }}</p>

        <div v-if="member.email" class="mt-6">
          <a
            :href="`mailto:${member.email}`"
            :aria-label="emailAria"
            class="inline-flex items-center gap-2 border border-white/40 px-3 py-1.5 text-xs uppercase tracking-[0.12em] text-white/90 transition-colors hover:border-white hover:bg-white hover:text-black"
          >
            <UIcon name="i-lucide-mail" class="size-3.5" />
            {{ content.panel.email }}
          </a>
        </div>
      </div>
    </div>
  </article>
</template>

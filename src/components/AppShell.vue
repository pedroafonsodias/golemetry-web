<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Bot, CalendarDays, Home, Settings, Smile, Star } from '@lucide/vue'

const route = useRoute()

const tabs = [
  { name: 'home', label: 'nav.today', icon: Home },
  { name: 'matches', label: 'nav.matches', icon: CalendarDays },
  { name: 'top5', label: 'nav.top5', icon: Star },
  { name: 'ai', label: 'nav.ai', icon: Smile },
  { name: 'robot', label: 'nav.robot', icon: Bot },
]

const current = computed(() => (route.name === 'match' ? 'matches' : route.name))
</script>

<template>
  <div class="min-h-dvh lg:flex">
    <aside
      class="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line)] bg-[var(--card)] px-3 py-5 lg:flex"
    >
      <RouterLink to="/" class="mb-6 flex items-center gap-2.5 px-2">
        <img src="/logo.png" alt="GoLemetry" class="h-10 w-10 rounded-xl" />
        <span>
          <span class="block text-base font-black leading-none tracking-tight">GoLemetry</span>
          <span class="mt-1 block text-[11px] muted">{{ $t('app.tagline') }}</span>
        </span>
      </RouterLink>

      <nav class="flex flex-col gap-1">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          :aria-current="current === tab.name ? 'page' : undefined"
          class="flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors"
          :class="
            current === tab.name
              ? 'bg-primary-container font-bold text-on-primary-container'
              : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)]'
          "
        >
          <component :is="tab.icon" :size="18" />
          {{ $t(tab.label) }}
        </RouterLink>
      </nav>

      <div class="mt-auto flex flex-col gap-1 border-t border-[var(--line)] pt-3">
        <RouterLink
          :to="{ name: 'settings' }"
          :aria-current="current === 'settings' ? 'page' : undefined"
          class="flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors"
          :class="
            current === 'settings'
              ? 'bg-primary-container text-on-primary-container'
              : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)]'
          "
        >
          <Settings :size="18" />
          {{ $t('nav.settings') }}
        </RouterLink>
        <p class="px-3 pt-2 text-[10px] muted">GoLemetry Web · v1.0.0</p>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col lg:pl-64">
      <!-- Android TopAppBar: primary container, onPrimary title and actions. -->
      <header
        class="sticky top-0 z-20 flex items-center justify-between bg-primary px-3 py-2.5 text-on-primary lg:hidden"
      >
        <RouterLink to="/" class="flex items-center gap-2 text-on-primary">
          <img
            src="/logo.png"
            alt=""
            class="h-7 w-7 rounded-md ring-1 ring-white/30"
          />
          <span class="text-sm font-black tracking-tight">GoLemetry</span>
        </RouterLink>
        <RouterLink
          :to="{ name: 'settings' }"
          class="rounded-full p-2 text-on-primary/90 hover:bg-white/10"
          :aria-label="$t('nav.settings')"
        >
          <Settings :size="19" />
        </RouterLink>
      </header>

      <main class="mx-auto w-full max-w-6xl flex-1 px-3 pb-24 pt-3 sm:px-5 sm:pt-4 lg:pb-10">
        <slot />
        <footer class="mt-8 border-t border-[var(--line)] pt-4 text-[11px] muted">
          <nav class="flex flex-wrap gap-x-4 gap-y-1.5">
            <a href="/guide.html" class="hover:underline">{{ $t('footer.guide') }}</a>
            <a href="/faq.html" class="hover:underline">{{ $t('footer.faq') }}</a>
            <a href="/about.html" class="hover:underline">{{ $t('footer.about') }}</a>
            <a href="/responsible-gambling.html" class="hover:underline">{{ $t('footer.responsible') }}</a>
            <a href="/privacy.html" class="hover:underline">{{ $t('footer.privacy') }}</a>
            <a
              href="https://golemetry-mcp.nexumbra.eu"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:underline"
            >
              MCP API
            </a>
          </nav>
        </footer>
      </main>

      <nav
        class="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-container)_94%,transparent)] px-1 pt-1 backdrop-blur lg:hidden"
      >
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          :aria-current="current === tab.name ? 'page' : undefined"
          class="flex flex-col items-center gap-0.5 px-1 py-1 text-[10px] font-medium"
        >
          <span
            class="flex h-7 w-12 items-center justify-center rounded-full transition-colors"
            :class="
              current === tab.name
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-[var(--on-surface-variant)]'
            "
          >
            <component
              :is="tab.icon"
              :size="20"
              :stroke-width="current === tab.name ? 2.4 : 2"
            />
          </span>
          <span
            :class="
              current === tab.name
                ? 'font-bold text-primary dark:text-brand-300'
                : 'text-[var(--on-surface-variant)]'
            "
          >
            {{ $t(tab.label) }}
          </span>
        </RouterLink>
      </nav>
    </div>
  </div>
</template>

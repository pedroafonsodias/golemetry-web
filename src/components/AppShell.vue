<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  CalendarDays,
  Home,
  Settings,
  Sparkles,
  Star,
  Trophy,
  Wallet,
} from '@lucide/vue'

const route = useRoute()

const tabs = [
  { name: 'home', label: 'nav.today', icon: Home },
  { name: 'matches', label: 'nav.matches', icon: CalendarDays },
  { name: 'top5', label: 'nav.top5', icon: Star },
  { name: 'ai', label: 'nav.ai', icon: Sparkles },
  { name: 'bets', label: 'nav.bets', icon: Wallet },
]

const current = computed(() => route.name)
</script>

<template>
  <div class="min-h-dvh lg:flex">
    <aside
      class="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line)] bg-[var(--card)] px-3 py-5 lg:flex"
    >
      <RouterLink to="/" class="mb-6 flex items-center gap-2.5 px-2">
        <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white">
          <Trophy :size="21" />
        </span>
        <span>
          <span class="block text-base font-black leading-none tracking-tight">Golemetry</span>
          <span class="mt-1 block text-[11px] muted">{{ $t('app.tagline') }}</span>
        </span>
      </RouterLink>

      <nav class="flex flex-col gap-1">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors"
          :class="
            current === tab.name
              ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
              : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
          "
        >
          <component :is="tab.icon" :size="18" />
          {{ $t(tab.label) }}
        </RouterLink>
      </nav>

      <div class="mt-auto flex flex-col gap-1 border-t border-[var(--line)] pt-3">
        <RouterLink
          :to="{ name: 'settings' }"
          class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors"
          :class="
            current === 'settings'
              ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
              : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
          "
        >
          <Settings :size="18" />
          {{ $t('nav.settings') }}
        </RouterLink>
        <p class="px-3 pt-2 text-[10px] muted">Golemetry Web · v1.0.0</p>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col lg:pl-64">
      <header
        class="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--page)_88%,transparent)] px-3 py-2.5 backdrop-blur lg:hidden"
      >
        <RouterLink to="/" class="flex items-center gap-2">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Trophy :size="17" />
          </span>
          <span class="text-sm font-black tracking-tight">Golemetry</span>
        </RouterLink>
        <RouterLink
          :to="{ name: 'settings' }"
          class="rounded-full p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          :aria-label="$t('nav.settings')"
        >
          <Settings :size="19" />
        </RouterLink>
      </header>

      <main class="mx-auto w-full max-w-6xl flex-1 px-3 pb-24 pt-3 sm:px-5 sm:pt-4 lg:pb-10">
        <slot />
      </main>

      <nav
        class="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--line)] bg-[color-mix(in_oklab,var(--card)_94%,transparent)] px-1 pt-1 backdrop-blur lg:hidden"
      >
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          class="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold"
          :class="
            current === tab.name
              ? 'text-brand-700 dark:text-brand-300'
              : 'text-slate-500 dark:text-slate-400'
          "
        >
          <component :is="tab.icon" :size="20" :stroke-width="current === tab.name ? 2.4 : 2" />
          {{ $t(tab.label) }}
        </RouterLink>
      </nav>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowRight, RefreshCw } from '@lucide/vue'
import AccuracyCard from '@/components/AccuracyCard.vue'
import AdSlot from '@/components/AdSlot.vue'
import EmptyState from '@/components/EmptyState.vue'
import TopPickCard from '@/components/TopPickCard.vue'
import { accuracyOf } from '@/lib/model'
import { formatLongDate, todayIso } from '@/lib/format'
import {
  allPredictions,
  ensureTopHistory,
  leagueOptions,
  loadCore,
  settings,
  state,
} from '@/store'

const router = useRouter()

const todayLabel = computed(() => formatLongDate(todayIso(), settings.lang))
const topPicks = computed(() => state.todayTop5.slice(0, 5))
const yesterdayStats = computed(() => accuracyOf(state.yesterday, 0.5))
const weekStats = computed(() => accuracyOf(state.week, 0.5))

const favoriteRows = computed(() => {
  return settings.favorites
    .map((leagueId) => {
      const league = leagueOptions.value.find((item) => item.leagueId === leagueId)
      const matches = state.week.filter((p) => p.leagueId === leagueId)
      const stats = accuracyOf(matches, 0.5)
      const name =
        league?.league ??
        allPredictions.value.find((p) => p.leagueId === leagueId)?.league ??
        `#${leagueId}`
      return { leagueId, name, stats, count: matches.length }
    })
    .filter((row) => row.count > 0)
})

function openMatch(matchId: string, date: string) {
  void router.push({ name: 'match', params: { id: matchId }, query: { date } })
}

onMounted(() => {
  if (!Object.keys(state.topHistory).length) void ensureTopHistory()
})
</script>

<template>
  <div class="space-y-3">
    <header class="flex items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-black tracking-tight">{{ $t('nav.today') }}</h1>
        <p class="text-xs muted first-letter:uppercase">{{ todayLabel }}</p>
      </div>
      <button
        type="button"
        class="btn btn-ghost !px-2.5"
        :disabled="state.loading"
        :aria-label="$t('common.retry')"
        @click="loadCore(true)"
      >
        <RefreshCw :size="16" :class="state.loading ? 'animate-spin' : ''" />
      </button>
    </header>

    <div
      v-if="state.errorKey"
      class="card flex flex-col gap-2 border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <p class="font-semibold">{{ $t(state.errorKey) }}</p>
      <p v-if="state.errorDetail" class="text-xs opacity-80">{{ state.errorDetail }}</p>
      <button class="btn btn-ghost self-start !py-1.5 text-xs" type="button" @click="loadCore(true)">
        {{ $t('common.retry') }}
      </button>
    </div>

    <div class="grid gap-3 lg:grid-cols-3">
      <div class="space-y-3 lg:col-span-2">
        <AccuracyCard
          :yesterday="state.yesterday"
          :week="state.week"
          :top-history="state.topHistory"
        />

        <section class="space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold">{{ $t('home.todayTop5') }}</h2>
            <RouterLink :to="{ name: 'top5' }" class="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
              {{ $t('home.viewAll') }} <ArrowRight :size="13" />
            </RouterLink>
          </div>

          <div v-if="state.loading && !topPicks.length" class="space-y-2">
            <div v-for="n in 3" :key="n" class="skeleton h-[92px]" />
          </div>
          <EmptyState
            v-else-if="!topPicks.length"
            :title="$t('home.noTop5')"
            :action-label="$t('common.retry')"
            @action="loadCore(true)"
          />
          <div v-else class="space-y-2">
            <TopPickCard
              v-for="(pick, index) in topPicks"
              :key="pick.matchId"
              :prediction="pick"
              :rank="index + 1"
              @open="openMatch(pick.matchId, pick.date)"
            />
          </div>
        </section>

        <AdSlot slot="home" />
      </div>

      <aside class="space-y-3">
        <section class="card p-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold">{{ $t('home.favorites') }}</h2>
            <RouterLink :to="{ name: 'settings' }" class="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
              {{ $t('settings.favorites') }}
            </RouterLink>
          </div>
          <p v-if="!favoriteRows.length" class="mt-2 text-xs muted">{{ $t('home.noFavorites') }}</p>
          <ul v-else class="mt-2 divide-y divide-[var(--line)]">
            <li v-for="row in favoriteRows" :key="row.leagueId" class="flex items-center gap-2 py-2">
              <div class="min-w-0 flex-1">
                <p class="truncate text-xs font-semibold">{{ row.name }}</p>
                <p class="text-[10px] muted">{{ row.count }} {{ $t('top5.settled') }}</p>
              </div>
              <span class="text-sm font-black tabular" :class="row.stats.percent != null && row.stats.percent >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'muted'">
                {{ row.stats.percent ?? '—' }}%
              </span>
            </li>
          </ul>
        </section>

        <section class="card p-4">
          <h2 class="text-sm font-bold">{{ $t('home.record') }}</h2>
          <div class="mt-2 grid grid-cols-2 gap-2 text-center">
            <div class="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/50">
              <p class="text-lg font-black tabular">{{ yesterdayStats.correct }}/{{ yesterdayStats.settled }}</p>
              <p class="text-[10px] muted">{{ $t('home.yesterday') }}</p>
            </div>
            <div class="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/50">
              <p class="text-lg font-black tabular">{{ weekStats.settled }}</p>
              <p class="text-[10px] muted">{{ $t('common.settled') }}</p>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

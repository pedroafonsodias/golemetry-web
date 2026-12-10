<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown, ChevronRight, Search } from '@lucide/vue'
import AdSlot from '@/components/AdSlot.vue'
import CountryFlag from '@/components/CountryFlag.vue'
import DateStrip from '@/components/DateStrip.vue'
import EmptyState from '@/components/EmptyState.vue'
import LockedCard from '@/components/LockedCard.vue'
import MatchCard from '@/components/MatchCard.vue'
import Segmented from '@/components/Segmented.vue'
import type { Prediction } from '@/api/types'
import { hasFinished, hasPublicPrediction } from '@/lib/model'
import { formatLongDate, todayIso } from '@/lib/format'
import { openReward, unlockedToday } from '@/lib/unlock'
import { leagueOptions, loadDate, settings, state, toggleBookmark } from '@/store'

const router = useRouter()
const route = useRoute()
const validDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const date = ref(validDate(route.query.date) ? route.query.date : todayIso())
const dayPredictions = ref<Prediction[]>([])
const loadingDay = ref(false)
const mode = ref('all')
const query = ref('')
const leagueId = ref('')
const collapsed = ref<Set<string>>(new Set())

const modes = computed(() => [
  { value: 'all', label: 'matches.all' },
  { value: 'favorites', label: 'matches.myLeagues' },
  { value: 'saved', label: 'matches.saved' },
  { value: 'prediction', label: 'matches.withPrediction' },
  { value: 'finished', label: 'matches.finished' },
])

async function loadDay() {
  loadingDay.value = true
  dayPredictions.value = await loadDate(date.value)
  loadingDay.value = false
}

onMounted(loadDay)
watch(date, loadDay)
watch(
  () => route.query.date,
  (value) => {
    if (validDate(value) && value !== date.value) date.value = value
  },
)
watch(date, (value) => {
  if (route.query.date !== value) {
    void router.replace({ name: 'matches', query: { ...route.query, date: value } })
  }
})

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return dayPredictions.value.filter((p) => {
    if (mode.value === 'favorites' && !settings.favorites.includes(p.leagueId ?? -1)) return false
    if (mode.value === 'saved' && !state.bookmarks.includes(p.matchId)) return false
    if (mode.value === 'prediction' && !hasPublicPrediction(p)) return false
    if (mode.value === 'finished' && !hasFinished(p)) return false
    if (leagueId.value && String(p.leagueId) !== leagueId.value) return false
    if (q) {
      const haystack = `${p.homeTeam} ${p.awayTeam} ${p.league} ${p.country ?? ''}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
})

const isTodayLocked = computed(() => date.value === todayIso() && !unlockedToday.value)

const groups = computed(() => {
  const map = new Map<string, Prediction[]>()
  for (const p of filtered.value) {
    const key = p.league || '—'
    const list = map.get(key) ?? []
    list.push(p)
    map.set(key, list)
  }
  return [...map.entries()]
    .map(([league, predictions]) => ({
      league,
      predictions: predictions.sort((a, b) =>
        (a.datetime ?? a.date).localeCompare(b.datetime ?? b.date),
      ),
    }))
    .sort((a, b) => a.league.localeCompare(b.league))
})

function toggleGroup(league: string) {
  const next = new Set(collapsed.value)
  if (next.has(league)) next.delete(league)
  else next.add(league)
  collapsed.value = next
}

function openMatch(prediction: Prediction) {
  void router.push({
    name: 'match',
    params: { id: prediction.matchId },
    query: { date: prediction.date },
  })
}
</script>

<template>
  <div class="space-y-3">
    <header class="flex items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-black tracking-tight">{{ $t('matches.title') }}</h1>
        <p class="text-xs muted">{{ $t('matches.subtitle') }}</p>
      </div>
      <span class="pill bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {{ filtered.length }}
      </span>
    </header>

    <DateStrip v-model="date" />
    <p class="text-[10px] font-semibold muted">
      {{ date === todayIso() ? $t('common.today') + ' · ' : '' }}{{ formatLongDate(date, settings.lang) }}
    </p>

    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div class="relative flex-1">
        <Search :size="15" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 muted" />
        <input
          v-model="query"
          class="input !pl-9"
          type="search"
          :placeholder="$t('common.search')"
        />
      </div>
      <select v-model="leagueId" class="input sm:w-56">
        <option value="">{{ $t('matches.leagues') }} · {{ $t('common.all') }}</option>
        <option v-for="league in leagueOptions" :key="league.leagueId" :value="String(league.leagueId)">
          {{ league.league }}
        </option>
      </select>
    </div>

    <Segmented v-model="mode" :options="modes" size="sm" />

    <LockedCard
      v-if="isTodayLocked"
      :title="$t('unlock.todayTitle')"
      :message="$t('unlock.todayMessage')"
      :button="$t('unlock.button')"
      @unlock="openReward"
    />
    <template v-else>
    <div v-if="loadingDay" class="space-y-2">
      <div v-for="n in 4" :key="n" class="skeleton h-[96px]" />
    </div>

    <EmptyState
      v-else-if="!groups.length"
      :title="mode === 'all' && !query ? $t('matches.empty') : $t('matches.emptyFilter')"
      :action-label="$t('matches.clearFilters')"
      @action="((mode = 'all'), (query = ''), (leagueId = ''))"
    />

    <div v-else class="space-y-2">
      <section
        v-for="group in groups"
        :key="group.league"
        class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
      >
        <button
          type="button"
          class="sticky top-0 z-10 flex w-full items-center gap-2 border-b border-[var(--line)] bg-[var(--card)] px-3 py-2 text-left"
          @click="toggleGroup(group.league)"
        >
          <CountryFlag
            :code="group.predictions[0]?.countryCode"
            :name="group.predictions[0]?.country"
            :size="12"
          />
          <span class="min-w-0 flex-1 truncate text-xs font-bold uppercase tracking-wide">
            {{ group.league }}
          </span>
          <span class="text-[10px] muted tabular">{{ group.predictions.length }}</span>
          <ChevronDown v-if="!collapsed.has(group.league)" :size="15" class="muted" />
          <ChevronRight v-else :size="15" class="muted" />
        </button>
        <div v-if="!collapsed.has(group.league)" class="space-y-1.5 p-1.5">
          <MatchCard
            v-for="prediction in group.predictions"
            :key="prediction.matchId"
            :prediction="prediction"
            :show-league="false"
            :bookmarked="state.bookmarks.includes(prediction.matchId)"
            @open="openMatch(prediction)"
            @bookmark="toggleBookmark(prediction.matchId)"
          />
        </div>
      </section>
    </div>

    </template>

    <AdSlot slot="matches" />
  </div>
</template>

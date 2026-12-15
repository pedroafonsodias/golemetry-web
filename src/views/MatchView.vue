<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Heart, Plus } from '@lucide/vue'
import AdSlot from '@/components/AdSlot.vue'
import CountryFlag from '@/components/CountryFlag.vue'
import EmptyState from '@/components/EmptyState.vue'
import LockedCard from '@/components/LockedCard.vue'
import Pill from '@/components/Pill.vue'
import StatusChip from '@/components/StatusChip.vue'
import TeamLogo from '@/components/TeamLogo.vue'
import type { Prediction } from '@/api/types'
import {
  hasFinished,
  hasPublicPrediction,
  isPredictionCorrect,
  matchStateOf,
  marketOdds,
  predictionLabel,
  probabilityFor,
  scoreOrXg,
} from '@/lib/model'
import { betFromPrediction } from '@/lib/placed'
import { marketLabelKey, marketShort } from '@/lib/ai'
import { fmtPct, fmtOdds, formatLongDate } from '@/lib/format'
import {
  addBet,
  allPredictions,
  loadDate,
  settings,
  state,
  toggleBookmark,
} from '@/store'
import { todayIso } from '@/lib/format'
import { openReward, unlockedToday } from '@/lib/unlock'

const route = useRoute()
const router = useRouter()
const loaded = ref<Prediction | null>(null)
const loading = ref(false)
const added = ref('')

const prediction = computed(
  () =>
    allPredictions.value.find((p) => p.matchId === String(route.params.id)) ??
    loaded.value,
)

const correct = computed(() =>
  prediction.value && hasPublicPrediction(prediction.value)
    ? isPredictionCorrect(prediction.value)
    : null,
)
const label = computed(() => (prediction.value ? predictionLabel(prediction.value) : null))
const bookmarked = computed(
  () => !!prediction.value && state.bookmarks.includes(prediction.value.matchId),
)
// A direct link to a match today is still today's paid content. History and
// future matches stay free; after the unlock the detail appears immediately.
const todayLocked = computed(
  () => prediction.value?.date === todayIso() && !unlockedToday.value,
)

const probabilities = computed(() => {
  const p = prediction.value
  if (!p) return []
  const rows = [
    { key: 'HOME_WIN', value: p.homeWinProbability },
    { key: 'DRAW', value: p.drawProbability },
    { key: 'AWAY_WIN', value: p.awayWinProbability },
  ]
  return rows.filter((row) => row.value != null)
})

const goalMarkets = computed(() => {
  const p = prediction.value
  if (!p) return []
  return [
    { key: 'OVER_2.5', value: p.over25Probability },
    { key: 'UNDER_2.5', value: p.under25Probability },
    { key: 'BTTS_YES', value: p.bttsYesProbability },
    { key: 'BTTS_NO', value: p.bttsNoProbability },
  ].filter((row) => row.value != null)
})

const aiBets = computed(() => prediction.value?.aiRecommendedBets ?? [])
const suggested = computed(() => prediction.value?.suggestedBets ?? [])

function addSingle(type: string, odds: number) {
  if (!prediction.value) return
  addBet(betFromPrediction(prediction.value, type, odds, settings.unitStake))
  added.value = type
  window.setTimeout(() => (added.value = ''), 1800)
}

function addSuggestion(type: string) {
  if (!prediction.value) return
  const odds = marketOdds(prediction.value, type)
  if (odds) addSingle(type, odds)
}

async function ensurePrediction() {
  if (prediction.value) return
  const date = String(route.query.date || '')
  if (!date) return
  loading.value = true
  const list = await loadDate(date)
  loaded.value = list.find((p) => p.matchId === String(route.params.id)) ?? null
  loading.value = false
}

onMounted(ensurePrediction)
watch(
  () => [route.params.id, route.query.date],
  () => {
    loaded.value = null
    void ensurePrediction()
  },
)
</script>

<template>
  <div class="space-y-3">
    <button type="button" class="btn btn-ghost !py-1.5 !px-2.5 text-xs" @click="router.back()">
      <ArrowLeft :size="15" /> {{ $t('common.back') }}
    </button>

    <div v-if="loading" class="skeleton h-64" />

    <EmptyState
      v-else-if="!prediction"
      :title="$t('common.noData')"
      :action-label="$t('common.back')"
      @action="router.back()"
    />

    <template v-else>
      <section class="card overflow-hidden">
        <div class="flex items-center gap-2 border-b border-[var(--line)] px-3 py-2">
          <CountryFlag :code="prediction.countryCode" :name="prediction.country" :size="13" />
          <span class="min-w-0 flex-1 truncate text-xs font-semibold muted">
            {{ prediction.league }}
            <span v-if="prediction.country"> · {{ prediction.country }}</span>
          </span>
          <StatusChip :prediction="prediction" />
          <button
            type="button"
            class="rounded-full p-1.5 text-slate-400 hover:text-brand-600"
            :aria-label="$t('common.save')"
            @click="toggleBookmark(prediction.matchId)"
          >
            <Heart
              :size="17"
              :fill="bookmarked ? 'currentColor' : 'none'"
              :class="bookmarked ? 'text-primary' : ''"
            />
          </button>
        </div>

        <div class="px-4 py-4">
          <div class="flex items-center justify-between gap-2 text-center">
            <div class="flex min-w-0 flex-1 flex-col items-center gap-1">
              <TeamLogo :id="prediction.homeTeamId" :name="prediction.homeTeam" :size="52" />
              <span class="line-clamp-2 text-sm font-bold leading-tight">{{ prediction.homeTeam }}</span>
            </div>
            <div class="shrink-0 px-1">
              <p
                v-if="hasFinished(prediction) && matchStateOf(prediction) !== 'awarded'"
                class="text-2xl font-black tabular"
              >
                {{ prediction.homeGoals ?? prediction.homeScore ?? '–' }} - {{ prediction.awayGoals ?? prediction.awayScore ?? '–' }}
              </p>
              <p v-else class="text-lg font-black muted">vs</p>
            </div>
            <div class="flex min-w-0 flex-1 flex-col items-center gap-1">
              <TeamLogo :id="prediction.awayTeamId" :name="prediction.awayTeam" :size="52" />
              <span class="line-clamp-2 text-sm font-bold leading-tight">{{ prediction.awayTeam }}</span>
            </div>
          </div>

          <p class="mt-3 text-center text-[10px] muted">
            {{ formatLongDate(prediction.date, settings.lang) }}
            <span v-if="prediction.venue"> · {{ prediction.venue }}</span>
          </p>

          <template v-if="!todayLocked">
            <div class="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <template v-if="hasPublicPrediction(prediction)">
                <Pill variant="brand" class="!text-sm !px-3 !py-1">
                  {{ label }} · {{ Math.round((prediction.confidence ?? 0) * 100) }}%
                </Pill>
              </template>
              <Pill v-else variant="outline">{{ $t('match.noPrediction') }}</Pill>
              <Pill v-if="correct === true" variant="success">{{ $t('common.correct') }}</Pill>
              <Pill v-else-if="correct === false" variant="danger">{{ $t('common.wrong') }}</Pill>
              <Pill v-if="prediction.backfilled" variant="warning">{{ $t('match.backfilled') }}</Pill>
            </div>
            <p v-if="!hasPublicPrediction(prediction)" class="mt-2 text-center text-[11px] muted">
              {{ $t('match.noPredictionNote') }}
            </p>
          </template>
        </div>
      </section>

      <LockedCard
        v-if="todayLocked"
        :title="$t('unlock.todayTitle')"
        :message="$t('unlock.todayMessage')"
        :button="$t('unlock.button')"
        @unlock="openReward"
      />

      <section v-if="!todayLocked && probabilities.length" class="card p-4">
        <h2 class="text-sm font-bold">{{ $t('match.probabilities') }}</h2>
        <div class="mt-3 space-y-2">
          <div v-for="row in probabilities" :key="row.key">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold">{{ $t(marketLabelKey(row.key)) }}</span>
              <span class="tabular muted">{{ fmtPct(row.value) }}</span>
            </div>
            <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                class="h-full rounded-full bg-brand-600"
                :style="{ width: `${Math.round((row.value ?? 0) * 100)}%` }"
              />
            </div>
          </div>
        </div>

        <div v-if="goalMarkets.length" class="mt-4 grid grid-cols-2 gap-2">
          <div
            v-for="row in goalMarkets"
            :key="row.key"
            class="rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/50"
          >
            <p class="text-[10px] font-semibold uppercase tracking-wide muted">
              {{ $t(marketLabelKey(row.key)) }}
            </p>
            <p class="mt-0.5 text-lg font-black tabular">{{ fmtPct(row.value) }}</p>
          </div>
        </div>

        <div v-if="prediction.cornersOver95Probability != null" class="mt-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/50">
          <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('match.corners') }}</p>
          <p class="mt-0.5 text-lg font-black tabular">{{ fmtPct(prediction.cornersOver95Probability) }}</p>
        </div>

        <div v-if="prediction.expectedGoalsHome != null" class="mt-2 flex items-center justify-between text-xs">
          <span class="muted">{{ $t('match.expectedGoals') }}</span>
          <span class="font-bold tabular">{{ scoreOrXg(prediction) }}</span>
        </div>
      </section>

      <section v-if="!todayLocked && suggested.length" class="card p-4">
        <h2 class="text-sm font-bold">{{ $t('match.markets') }}</h2>
        <ul class="mt-2 divide-y divide-[var(--line)]">
          <li v-for="bet in suggested" :key="bet.type" class="flex items-center gap-2 py-2">
            <span class="min-w-0 flex-1 text-xs font-semibold">
              {{ $t(marketLabelKey(bet.type)) }}
              <span class="ml-1 font-normal muted">{{ marketShort(bet.type) }}</span>
            </span>
            <span class="text-sm font-black tabular">{{ fmtOdds(bet.odds) }}</span>
            <button type="button" class="btn btn-soft !px-2 !py-1 text-[11px]" @click="addSuggestion(bet.type)">
              <Plus :size="12" /> {{ $t('common.add') }}
            </button>
          </li>
        </ul>
      </section>

      <section v-if="!todayLocked && aiBets.length" class="card p-4">
        <h2 class="text-sm font-bold">{{ $t('match.aiBets') }}</h2>
        <ul class="mt-2 space-y-2">
          <li v-for="bet in aiBets" :key="bet.type" class="rounded-xl border border-[var(--line)] p-2.5">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold">{{ $t(marketLabelKey(bet.type)) }}</span>
              <Pill v-if="bet.risk?.label" variant="neutral">{{ bet.risk.label }}</Pill>
              <span class="ml-auto text-sm font-black tabular">{{ fmtOdds(bet.odds) }}</span>
            </div>
            <p v-if="bet.rationale" class="mt-1 text-[11px] muted">{{ bet.rationale }}</p>
            <div class="mt-2 flex items-center gap-2 text-[11px] muted">
              <span>{{ $t('common.probability') }} {{ fmtPct(bet.probability) }}</span>
              <span v-if="probabilityFor(prediction, bet.type) != null">
                · {{ $t('ai.edge') }}
                {{ fmtPct(bet.probability - 1 / bet.odds) }}
              </span>
              <button
                type="button"
                class="btn btn-primary ml-auto !px-2 !py-1 text-[11px]"
                @click="addSingle(bet.type, bet.odds)"
              >
                <Plus :size="12" /> {{ $t('common.add') }}
              </button>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="!todayLocked && prediction.analysis" class="card p-4">
        <h2 class="text-sm font-bold">{{ $t('common.analysis') }}</h2>
        <p class="mt-1 text-xs leading-relaxed muted">{{ prediction.analysis }}</p>
      </section>

      <section v-if="!todayLocked && prediction.newsImpact?.summary" class="card p-4">
        <h2 class="text-sm font-bold">{{ $t('match.news') }}</h2>
        <p class="mt-1 text-xs leading-relaxed muted">{{ prediction.newsImpact.summary }}</p>
      </section>

      <p v-if="added" class="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6">
        {{ $t('bets.betAdded') }}
      </p>

      <AdSlot slot="matches" />
    </template>
  </div>
</template>

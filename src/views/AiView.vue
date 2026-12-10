<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Check, Plus, Sparkles, Trash2 } from '@lucide/vue'
import AdSlot from '@/components/AdSlot.vue'
import AiBetCard from '@/components/AiBetCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import LockedCard from '@/components/LockedCard.vue'
import Pill from '@/components/Pill.vue'
import Segmented from '@/components/Segmented.vue'
import type { Prediction } from '@/api/types'
import {
  betAccuracy,
  buildCombos,
  buildSingles,
  buildTargetCombo,
  comboAccuracy,
  comboOutcome,
  customComboEdge,
  customComboOdds,
  customComboProbability,
  legKey,
  marketLabelKey,
  sortCombos,
  sortSingles,
  toggleLeg,
  type AiBetRow,
  type AiComboRow,
  type AiSort,
  type MarketGroup,
} from '@/lib/ai'
import { betFromCombo, betFromSingle } from '@/lib/placed'
import { fmtOdds, fmtPct, todayIso } from '@/lib/format'
import { addBet, settings, state } from '@/store'
import { openReward, unlockedToday } from '@/lib/unlock'

const router = useRouter()

const range = ref('today')
const tab = ref('singles')
const risk = ref(3)
const market = ref('ALL')
const sort = ref<AiSort>('ODDS_DESC')
const query = ref('')
const selectedKeys = ref<string[]>([])
const assistantInput = ref('')
const assistantRows = ref<AiBetRow[]>([])
const assistantCombo = ref<AiComboRow | null>(null)
const assistantMessage = ref('')
const added = ref('')
const visible = ref(30)
const visibleCustom = ref(40)
const customQuery = ref('')

const rangeOptions = computed(() => [
  { value: 'today', label: 'ai.today' },
  { value: 'yesterday', label: 'ai.yesterday' },
  { value: 'week', label: 'ai.thisWeek' },
])

const tabs = computed(() => [
  { value: 'singles', label: 'ai.singles' },
  { value: 'combos', label: 'ai.combos' },
  { value: 'custom', label: 'ai.custom' },
  { value: 'assistant', label: 'ai.assistant' },
])

const riskOptions = computed(() => [
  { value: '1', label: 'ai.safest' },
  { value: '2', label: 'ai.safe' },
  { value: '3', label: 'ai.balanced' },
  { value: '4', label: 'ai.risky' },
  { value: '5', label: 'ai.riskiest' },
])

const marketOptions = computed(() => [
  { value: 'ALL', label: 'common.all' },
  { value: 'OUTCOME', label: 'markets.outcome' },
  { value: 'OU', label: 'match.over25' },
  { value: 'BTTS', label: 'match.bttsYes' },
])

const source = computed<Prediction[]>(() => {
  if (range.value === 'today') return state.today
  if (range.value === 'yesterday') return state.yesterday
  const today = todayIso()
  const map = new Map<string, Prediction>()
  for (const p of state.week) {
    if (p.date < today) map.set(p.matchId, p)
  }
  return [...map.values()]
})

const singles = computed(() =>
  buildSingles(source.value, {
    risk: risk.value,
    market: market.value as MarketGroup,
    query: query.value,
  }),
)

const sortedSingles = computed(() => sortSingles(singles.value, sort.value))
const visibleSingles = computed(() => sortedSingles.value.slice(0, visible.value))
const combos = computed(() => sortCombos(buildCombos(singles.value), sort.value))

const yesterdaySingles = computed(() =>
  buildSingles(state.yesterday, {
    risk: risk.value,
    market: market.value as MarketGroup,
    query: query.value,
  }),
)
const yesterdayCombos = computed(() => buildCombos(yesterdaySingles.value))
const yesterdayStats = computed(() => betAccuracy(yesterdaySingles.value))
const yesterdayComboStats = computed(() => comboAccuracy(yesterdayCombos.value))

const pool = computed(() => buildSingles(state.today, { risk: 3, market: 'ALL' }))
const customPool = computed(() => {
  const q = customQuery.value.trim().toLowerCase()
  if (!q) return pool.value
  return pool.value.filter((row) =>
    `${row.prediction.homeTeam} ${row.prediction.awayTeam} ${row.prediction.league}`
      .toLowerCase()
      .includes(q),
  )
})
const visiblePool = computed(() => customPool.value.slice(0, visibleCustom.value))

const selectedRows = computed(() =>
  pool.value.filter((row) => selectedKeys.value.includes(legKey(row))),
)
const comboOdds = computed(() => customComboOdds(selectedRows.value))
const comboProbability = computed(() => customComboProbability(selectedRows.value))
const comboEdge = computed(() => customComboEdge(comboOdds.value, comboProbability.value))

watch([range, risk, market, query, sort], () => {
  visible.value = 30
})

function toggle(row: AiBetRow) {
  selectedKeys.value = toggleLeg(selectedKeys.value, legKey(row))
}

function addSingle(row: AiBetRow) {
  addBet(betFromSingle(row, settings.unitStake))
  toast()
}

function addCombo(combo: AiComboRow) {
  addBet(betFromCombo(combo, settings.unitStake))
  toast()
}

function addCustom() {
  const rows = selectedRows.value
  const odds = comboOdds.value
  const probability = comboProbability.value
  if (rows.length < 2 || !odds || !probability) return
  addCombo({ name: `${rows.length}-fold`, odds, probability, legs: rows })
  selectedKeys.value = []
}

function toast() {
  added.value = '1'
  window.setTimeout(() => (added.value = ''), 1600)
}

function openMatch(row: AiBetRow) {
  void router.push({
    name: 'match',
    params: { id: row.prediction.matchId },
    query: { date: row.prediction.date },
  })
}

function ask(prompt: string) {
  assistantInput.value = prompt
  assistantRows.value = []
  assistantCombo.value = null
  assistantMessage.value = ''
  const text = prompt.toLowerCase()
  const available = buildSingles(state.today, { risk: 3, market: 'ALL' })
  if (!available.length) {
    assistantMessage.value = 'ai.noPicks'
    return
  }

  const legsMatch = text.match(/(\d+)\s*(?:leg|legs|fold|perna|pernas|pata|patas|selecc|selection)/)
  const oddsMatch =
    text.match(/(?:odds?|cota|cuota|quote|quota|wert|waarde)[^\d]{0,8}(\d+(?:[.,]\d+)?)/) ||
    text.match(/(\d+(?:[.,]\d+)?)/)
  const wantsValue = /value|valor|valeur|wert|waarde/.test(text)
  const wantsCombo = /combo|acumul|acca|parlay|kombi|combin/.test(text)

  if (legsMatch) {
    const legs = Number(legsMatch[1])
    const picked = buildTargetCombo(available, { legs })
    if (!picked.length) {
      assistantMessage.value = 'ai.noPicks'
      return
    }
    assistantCombo.value = {
      name: `${picked.length}-fold`,
      odds: picked.reduce((total, row) => total * row.odds, 1),
      probability: picked.reduce((total, row) => total * row.probability, 1),
      legs: picked,
    }
    return
  }

  if (oddsMatch) {
    const target = Number(oddsMatch[1].replace(',', '.'))
    if (target > 1.5) {
      const picked = buildTargetCombo(available, { targetOdds: target })
      if (!picked.length) {
        assistantMessage.value = 'ai.noPicks'
        return
      }
      if (picked.length === 1) {
        assistantRows.value = picked
      } else {
        assistantCombo.value = {
          name: `${picked.length}-fold`,
          odds: picked.reduce((total, row) => total * row.odds, 1),
          probability: picked.reduce((total, row) => total * row.probability, 1),
          legs: picked,
        }
      }
      return
    }
  }

  if (wantsValue) {
    const best = [...available]
      .sort((a, b) => b.probability - 1 / b.odds - (a.probability - 1 / a.odds))
      .slice(0, wantsCombo ? 2 : 1)
    if (best.length === 1) assistantRows.value = best
    else {
      assistantCombo.value = {
        name: '2-fold',
        odds: best.reduce((total, row) => total * row.odds, 1),
        probability: best.reduce((total, row) => total * row.probability, 1),
        legs: best,
      }
    }
    return
  }

  const safest = [...available].sort((a, b) => b.probability - a.probability)[0]
  assistantRows.value = [safest]
}

const quickPrompts = computed(() => [
  { label: 'ai.safest', prompt: 'safest bet' },
  { label: 'ai.bestValue', prompt: 'best value' },
  { label: 'ai.targetOdds', prompt: 'safest for odds of 2' },
  { label: 'ai.folds', prompt: '3 leg combo' },
])

</script>

<template>
  <div class="space-y-3">
    <header>
      <h1 class="text-2xl font-black tracking-tight">{{ $t('ai.title') }}</h1>
      <p class="text-xs muted">{{ $t('ai.subtitle') }}</p>
    </header>

    <LockedCard
      v-if="!unlockedToday"
      :title="$t('unlock.aiTitle')"
      :message="$t('unlock.aiMessage')"
      :button="$t('unlock.button')"
      @unlock="openReward"
    />
    <div v-if="unlockedToday" class="space-y-3">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Segmented v-model="range" :options="rangeOptions" size="sm" />
      <Segmented v-model="tab" :options="tabs" size="sm" />
    </div>

    <section v-if="range === 'yesterday'" class="card grid grid-cols-2 gap-2 p-3 text-center">
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('ai.singles') }}</p>
        <p class="text-xl font-black tabular">{{ yesterdayStats.won }}/{{ yesterdayStats.settled }}</p>
        <p class="text-[10px] muted">{{ yesterdayStats.percent == null ? '—' : yesterdayStats.percent + '%' }}</p>
      </div>
      <div class="border-l border-[var(--line)]">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('ai.combos') }}</p>
        <p class="text-xl font-black tabular">{{ yesterdayComboStats.won }}/{{ yesterdayComboStats.settled }}</p>
        <p class="text-[10px] muted">{{ yesterdayComboStats.percent == null ? '—' : yesterdayComboStats.percent + '%' }}</p>
      </div>
    </section>

    <section v-if="tab !== 'assistant'" class="card space-y-2 p-3">
      <div class="flex flex-col gap-2 sm:flex-row">
        <select v-model="market" class="input sm:w-44">
          <option v-for="option in marketOptions" :key="option.value" :value="option.value">
            {{ $t(option.label) }}
          </option>
        </select>
        <select v-model="sort" class="input sm:w-44">
          <option value="ODDS_DESC">{{ $t('common.odds') }} ↓</option>
          <option value="ODDS_ASC">{{ $t('common.odds') }} ↑</option>
          <option value="DATE_ASC">{{ $t('common.date') }} ↑</option>
          <option value="DATE_DESC">{{ $t('common.date') }} ↓</option>
        </select>
        <input v-model="query" class="input flex-1" type="search" :placeholder="$t('common.search')" />
      </div>
      <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('ai.risk') }}</span>
        <button
          v-for="option in riskOptions"
          :key="option.value"
          type="button"
          class="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
          :class="
            risk === Number(option.value)
              ? 'border-primary bg-primary text-on-primary'
              : 'border-[var(--line)] muted'
          "
          @click="risk = Number(option.value)"
        >
          {{ $t(option.label) }}
        </button>
      </div>
    </section>

    <template v-if="tab === 'singles'">
      <div v-if="!sortedSingles.length" class="card p-4 text-xs muted">{{ $t('ai.noPicks') }}</div>
      <div v-else class="space-y-2">
        <AiBetCard
          v-for="row in visibleSingles"
          :key="legKey(row)"
          :row="row"
          :show-result="range === 'yesterday'"
          @add="addSingle(row)"
          @open="openMatch(row)"
        />
        <button
          v-if="sortedSingles.length > visibleSingles.length"
          type="button"
          class="btn btn-ghost w-full"
          @click="visible += 30"
        >
          {{ $t('common.showMore') }} ({{ sortedSingles.length - visibleSingles.length }})
        </button>
      </div>
    </template>

    <template v-else-if="tab === 'combos'">
      <div v-if="!combos.length" class="card p-4 text-xs muted">{{ $t('ai.noPicks') }}</div>
      <div v-else class="space-y-2">
        <article v-for="combo in combos" :key="combo.name" class="card p-3">
          <div class="flex items-center gap-2">
            <Pill variant="brand">{{ $t('ai.fold', { n: combo.legs.length }) }}</Pill>
            <span class="text-sm font-black tabular">{{ fmtOdds(combo.odds) }}</span>
            <span class="text-[11px] muted">{{ fmtPct(combo.probability) }}</span>
            <Pill
              v-if="range === 'yesterday' && comboOutcome(combo) === 'WON'"
              variant="success"
            >
              {{ $t('common.won') }}
            </Pill>
            <Pill
              v-else-if="range === 'yesterday' && comboOutcome(combo) === 'LOST'"
              variant="danger"
            >
              {{ $t('common.lost') }}
            </Pill>
            <button
              type="button"
              class="btn btn-primary ml-auto !px-2 !py-1 text-[11px]"
              @click="addCombo(combo)"
            >
              <Plus :size="12" /> {{ $t('ai.register') }}
            </button>
          </div>
          <ul class="mt-2 space-y-1">
            <li
              v-for="leg in combo.legs"
              :key="legKey(leg)"
              class="flex items-center gap-2 text-[11px]"
            >
              <span class="min-w-0 flex-1 truncate">
                {{ leg.prediction.homeTeam }} v {{ leg.prediction.awayTeam }}
              </span>
              <span class="muted">{{ $t(marketLabelKey(leg.type)) }}</span>
              <span class="font-semibold tabular">{{ fmtOdds(leg.odds) }}</span>
            </li>
          </ul>
        </article>
      </div>
    </template>

    <template v-else-if="tab === 'custom'">
      <section class="card p-3">
        <p class="text-xs muted">{{ $t('ai.selectLegs') }}</p>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <Pill variant="brand">{{ $t('ai.selected', { count: selectedRows.length }) }}</Pill>
          <span class="text-xs muted">{{ $t('ai.combinedOdds') }}</span>
          <span class="text-sm font-black tabular">{{ fmtOdds(comboOdds) }}</span>
          <span class="text-xs muted">{{ $t('ai.combinedProbability') }}</span>
          <span class="text-sm font-black tabular">{{ fmtPct(comboProbability) }}</span>
          <span
            v-if="comboEdge != null"
            class="text-[11px] font-semibold"
            :class="comboEdge > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'muted'"
          >
            {{ $t('ai.edge') }} {{ fmtPct(comboEdge) }}
          </span>
          <button
            type="button"
            class="btn btn-ghost !px-2 !py-1 text-[11px]"
            :disabled="!selectedKeys.length"
            @click="selectedKeys = []"
          >
            <Trash2 :size="12" /> {{ $t('ai.clear') }}
          </button>
          <button
            type="button"
            class="btn btn-primary !px-2 !py-1 text-[11px]"
            :disabled="selectedRows.length < 2 || !comboOdds"
            @click="addCustom"
          >
            <Check :size="12" /> {{ $t('ai.register') }}
          </button>
        </div>
      </section>

      <input v-model="customQuery" class="input" type="search" :placeholder="$t('common.search')" />
      <div v-if="!customPool.length" class="card p-4 text-xs muted">{{ $t('ai.noPicks') }}</div>
      <div v-else class="space-y-2">
        <button
          v-for="row in visiblePool"
          :key="legKey(row)"
          type="button"
          class="card flex w-full items-center gap-2 px-3 py-2 text-left"
          :class="selectedKeys.includes(legKey(row)) ? '!border-primary' : ''"
          @click="toggle(row)"
        >
          <span
            class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
            :class="
              selectedKeys.includes(legKey(row))
                ? 'border-primary bg-primary text-on-primary'
                : 'border-[var(--line)]'
            "
          >
            <Check v-if="selectedKeys.includes(legKey(row))" :size="12" />
          </span>
          <span class="min-w-0 flex-1 truncate text-xs font-semibold">
            {{ row.prediction.homeTeam }} v {{ row.prediction.awayTeam }}
          </span>
          <span class="text-[10px] muted">{{ $t(marketLabelKey(row.type)) }}</span>
          <span class="text-xs font-black tabular">{{ fmtOdds(row.odds) }}</span>
        </button>
        <button
          v-if="customPool.length > visiblePool.length"
          type="button"
          class="btn btn-ghost w-full"
          @click="visibleCustom += 40"
        >
          {{ $t('common.showMore') }} ({{ customPool.length - visiblePool.length }})
        </button>
      </div>
    </template>

    <template v-else>
      <section class="card p-3">
        <div class="flex items-center gap-2">
          <Sparkles :size="16" class="text-brand-600" />
          <h2 class="text-sm font-bold">{{ $t('ai.assistant') }}</h2>
        </div>
        <p class="mt-1 text-[11px] muted">{{ $t('ai.assistantHint') }}</p>
        <form class="mt-2 flex gap-2" @submit.prevent="ask(assistantInput)">
          <input
            v-model="assistantInput"
            class="input flex-1"
            :placeholder="$t('ai.assistantPlaceholder')"
          />
          <button type="submit" class="btn btn-primary">{{ $t('ai.build') }}</button>
        </form>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <button
            v-for="prompt in quickPrompts"
            :key="prompt.label"
            type="button"
            class="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] font-semibold muted hover:border-brand-400"
            @click="ask(prompt.prompt)"
          >
            {{ $t(prompt.label) }}
          </button>
        </div>
      </section>

      <div v-if="assistantMessage" class="card p-4 text-xs muted">{{ $t(assistantMessage) }}</div>

      <div v-else-if="assistantCombo" class="space-y-2">
        <article class="card p-3">
          <div class="flex items-center gap-2">
            <Pill variant="brand">{{ $t('ai.fold', { n: assistantCombo.legs.length }) }}</Pill>
            <span class="text-sm font-black tabular">{{ fmtOdds(assistantCombo.odds) }}</span>
            <span class="text-[11px] muted">{{ fmtPct(assistantCombo.probability) }}</span>
            <button
              type="button"
              class="btn btn-primary ml-auto !px-2 !py-1 text-[11px]"
              @click="addCombo(assistantCombo)"
            >
              <Plus :size="12" /> {{ $t('ai.register') }}
            </button>
          </div>
          <ul class="mt-2 space-y-1">
            <li v-for="leg in assistantCombo.legs" :key="legKey(leg)" class="flex items-center gap-2 text-[11px]">
              <span class="min-w-0 flex-1 truncate">{{ leg.prediction.homeTeam }} v {{ leg.prediction.awayTeam }}</span>
              <span class="muted">{{ $t(marketLabelKey(leg.type)) }}</span>
              <span class="font-semibold tabular">{{ fmtOdds(leg.odds) }}</span>
            </li>
          </ul>
        </article>
      </div>

      <div v-else-if="assistantRows.length" class="space-y-2">
        <AiBetCard
          v-for="row in assistantRows"
          :key="legKey(row)"
          :row="row"
          @add="addSingle(row)"
          @open="openMatch(row)"
        />
      </div>
    </template>

    <p
      v-if="added"
      class="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6"
    >
      {{ $t('bets.betAdded') }}
    </p>

    <AdSlot slot="ai" />
    </div>
  </div>
</template>

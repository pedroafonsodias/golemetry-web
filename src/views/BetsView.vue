<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, Trash2 } from '@lucide/vue'
import AdSlot from '@/components/AdSlot.vue'
import EmptyState from '@/components/EmptyState.vue'
import Modal from '@/components/Modal.vue'
import Pill from '@/components/Pill.vue'
import Segmented from '@/components/Segmented.vue'
import type { BetOutcome, Prediction } from '@/api/types'
import {
  bankrollRows,
  betProfit,
  latestDays,
  placedBetLabel,
  placedBetOutcome,
  simulateAiCombos,
  simulateCustom,
  simulateTop5,
  summarizeBankroll,
  type BankrollRow,
} from '@/lib/bankroll'
import { marketLabelKey, type MarketGroup } from '@/lib/ai'
import { manualBet as makeManualBet } from '@/lib/placed'
import { fmtMoney, fmtOdds, fmtPct, fmtSignedMoney, localeFor, todayIso } from '@/lib/format'
import {
  addBet,
  clearBets,
  predictionsByMatch,
  removeBet,
  setBetResult,
  settings,
  state,
} from '@/store'

const { t } = useI18n()
const money = (value: number) => fmtMoney(value, 'EUR', localeFor(settings.lang))
const signedMoney = (value: number) => fmtSignedMoney(value, 'EUR', localeFor(settings.lang))
const tab = ref('active')
const showAdd = ref(false)
const added = ref(false)
const manual = ref({
  date: todayIso(),
  label: '',
  type: 'HOME_WIN',
  odds: 2,
  stake: settings.unitStake,
})

const rows = computed(() => bankrollRows(state.bets, predictionsByMatch.value))
const summary = computed(() => summarizeBankroll(settings.startingBankroll, rows.value))

const withOutcome = computed(() =>
  state.bets
    .map((bet) => ({
      bet,
      outcome: placedBetOutcome(bet, predictionsByMatch.value),
      label: placedBetLabel(bet),
    }))
    .sort((a, b) => b.bet.placedAt - a.bet.placedAt),
)

const activeBets = computed(() =>
  withOutcome.value.filter((row) => row.outcome === 'PENDING'),
)
const historyBets = computed(() =>
  withOutcome.value.filter((row) => row.outcome !== 'PENDING'),
)

const tabs = computed(() => [
  { value: 'active', label: 'bets.active' },
  { value: 'history', label: 'bets.history' },
  { value: 'simulator', label: 'bets.simulator' },
])

const betTypes = [
  'HOME_WIN',
  'DRAW',
  'AWAY_WIN',
  'OVER_2.5',
  'UNDER_2.5',
  'BTTS_YES',
  'BTTS_NO',
]

const weekByDate = computed<Record<string, Prediction[]>>(() => {
  const map: Record<string, Prediction[]> = {}
  for (const p of state.week) {
    ;(map[p.date] ??= []).push(p)
  }
  return map
})

const simStrategy = ref('top5')
const simDays = ref('7')
const simStake = ref(settings.unitStake)
const simFold = ref('3')
const simRisk = ref('3')
const simMarket = ref('ALL')
const simLegs = ref('3')
const simResults = ref<BankrollRow[] | null>(null)

const simSummary = computed(() =>
  simResults.value ? summarizeBankroll(0, simResults.value) : null,
)

const simStakeValid = computed(() => {
  const stake = Number(simStake.value)
  return Number.isFinite(stake) && stake > 0
})

function runSimulation() {
  const stake = Number(simStake.value)
  if (!Number.isFinite(stake) || stake <= 0) {
    simResults.value = []
    return
  }
  const days = latestDays(weekByDate.value, Number(simDays.value), todayIso())
  if (simStrategy.value === 'top5') {
    simResults.value = simulateTop5(days, stake)
  } else if (simStrategy.value === 'ai') {
    simResults.value = simulateAiCombos(days, stake, Number(simFold.value))
  } else {
    simResults.value = simulateCustom(days, stake, {
      risk: Number(simRisk.value),
      market: simMarket.value as MarketGroup,
      legs: Number(simLegs.value),
    })
  }
}

function askClear() {
  if (window.confirm(t('bets.clearConfirm'))) clearBets()
}

const manualValid = computed(() => {
  const odds = Number(manual.value.odds)
  const stake = Number(manual.value.stake)
  return (
    !!manual.value.label.trim() &&
    !!manual.value.date &&
    Number.isFinite(odds) &&
    odds > 1 &&
    Number.isFinite(stake) &&
    stake > 0
  )
})

function submitManual() {
  if (!manualValid.value) return
  addBet(
    makeManualBet({
      date: manual.value.date,
      label: manual.value.label.trim(),
      type: manual.value.type,
      odds: manual.value.odds,
      stake: manual.value.stake,
    }),
  )
  showAdd.value = false
  manual.value = {
    date: todayIso(),
    label: '',
    type: 'HOME_WIN',
    odds: 2,
    stake: settings.unitStake,
  }
  added.value = true
  window.setTimeout(() => (added.value = false), 1600)
}

function outcomeVariant(outcome: BetOutcome) {
  if (outcome === 'WON') return 'success'
  if (outcome === 'LOST') return 'danger'
  if (outcome === 'VOID') return 'warning'
  return 'outline'
}

function profitClass(profit: number) {
  return profit > 0 ? 'text-emerald-600 dark:text-emerald-400' : profit < 0 ? 'text-rose-600 dark:text-rose-400' : 'muted'
}
</script>

<template>
  <div class="space-y-3">
    <header class="flex items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-black tracking-tight">{{ $t('bets.title') }}</h1>
        <p class="text-xs muted">{{ $t('bets.subtitle') }}</p>
      </div>
      <button
        type="button"
        class="btn btn-primary !px-2.5"
        :aria-label="$t('bets.addBet')"
        @click="showAdd = true"
      >
        <Plus :size="15" /> <span class="hidden sm:inline">{{ $t('bets.addBet') }}</span>
      </button>
    </header>

    <section class="card grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('bets.balance') }}</p>
        <p class="text-xl font-black tabular">{{ money(summary.balance) }}</p>
      </div>
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('bets.profit') }}</p>
        <p class="text-xl font-black tabular" :class="profitClass(summary.profit)">
          {{ signedMoney(summary.profit) }}
        </p>
      </div>
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('bets.inPlay') }}</p>
        <p class="text-xl font-black tabular">{{ money(summary.pendingStake) }}</p>
      </div>
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('bets.winRate') }}</p>
        <p class="text-xl font-black tabular">{{ summary.winRate == null ? '—' : fmtPct(summary.winRate) }}</p>
      </div>
    </section>

    <div class="flex items-center justify-between gap-2">
      <Segmented v-model="tab" :options="tabs" size="sm" />
      <button
        v-if="state.bets.length"
        type="button"
        class="text-[11px] font-semibold text-rose-600 dark:text-rose-400"
        @click="askClear"
      >
        {{ $t('bets.clearHistory') }}
      </button>
    </div>

    <template v-if="tab === 'active'">
      <EmptyState v-if="!activeBets.length" :title="$t('bets.empty')" />
      <div v-else class="space-y-2">
        <article v-for="row in activeBets" :key="row.bet.id" class="card p-3">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1 truncate text-xs font-semibold">{{ row.label }}</span>
            <Pill :variant="outcomeVariant(row.outcome)">{{ $t('common.pending') }}</Pill>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px] muted">
            <span>{{ row.bet.date }}</span>
            <span>{{ $t(marketLabelKey(row.bet.type)) }}</span>
            <span>{{ $t('bets.oddsLabel') }} {{ fmtOdds(row.bet.odds) }}</span>
            <span>{{ $t('bets.stake') }} {{ money(row.bet.stake) }}</span>
            <span v-if="row.bet.legs.length">{{ row.bet.legs.length }} {{ $t('ai.legs') }}</span>
          </div>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button type="button" class="btn btn-soft !px-2 !py-1 text-[11px]" @click="setBetResult(row.bet.id, 'WON')">
              {{ $t('common.won') }}
            </button>
            <button type="button" class="btn btn-ghost !px-2 !py-1 text-[11px]" @click="setBetResult(row.bet.id, 'LOST')">
              {{ $t('common.lost') }}
            </button>
            <button type="button" class="btn btn-ghost !px-2 !py-1 text-[11px]" @click="setBetResult(row.bet.id, 'VOID')">
              {{ $t('common.void') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost ml-auto !px-2 !py-1 text-[11px]"
              :aria-label="$t('common.remove')"
              @click="removeBet(row.bet.id)"
            >
              <Trash2 :size="12" />
            </button>
          </div>
        </article>
      </div>
    </template>

    <template v-else-if="tab === 'history'">
      <EmptyState v-if="!historyBets.length" :title="$t('bets.empty')" />
      <div v-else class="space-y-2">
        <article v-for="row in historyBets" :key="row.bet.id" class="card p-3">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1 truncate text-xs font-semibold">{{ row.label }}</span>
            <Pill :variant="outcomeVariant(row.outcome)">{{ $t(`common.${row.outcome.toLowerCase()}`) }}</Pill>
            <span class="text-xs font-black tabular" :class="profitClass(betProfit(row.bet.stake, row.bet.odds, row.outcome))">
              {{ signedMoney(betProfit(row.bet.stake, row.bet.odds, row.outcome)) }}
            </span>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px] muted">
            <span>{{ row.bet.date }}</span>
            <span>{{ $t(marketLabelKey(row.bet.type)) }}</span>
            <span>{{ $t('bets.oddsLabel') }} {{ fmtOdds(row.bet.odds) }}</span>
            <span>{{ $t('bets.stake') }} {{ money(row.bet.stake) }}</span>
            <button type="button" class="ml-auto text-[10px] font-semibold" @click="setBetResult(row.bet.id, null)">
              {{ $t('bets.settle') }}
            </button>
            <button type="button" class="text-[10px] font-semibold" @click="removeBet(row.bet.id)">
              {{ $t('common.remove') }}
            </button>
          </div>
        </article>
      </div>
    </template>

    <template v-else>
      <section class="card space-y-2 p-3">
        <p class="text-[11px] muted">{{ $t('bets.simulateHint') }}</p>
        <div class="grid gap-2 sm:grid-cols-3">
          <select v-model="simStrategy" class="input">
            <option value="top5">{{ $t('bets.top5Strategy') }}</option>
            <option value="ai">{{ $t('bets.aiStrategy') }}</option>
            <option value="custom">{{ $t('bets.customStrategy') }}</option>
          </select>
          <select v-model="simDays" class="input">
            <option value="3">3 {{ $t('bets.days') }}</option>
            <option value="5">5 {{ $t('bets.days') }}</option>
            <option value="7">7 {{ $t('bets.days') }}</option>
          </select>
          <input v-model.number="simStake" class="input" type="number" min="1" step="1" :aria-label="$t('bets.stake')" />
        </div>
        <div v-if="simStrategy === 'ai'" class="grid gap-2 sm:grid-cols-3">
          <select v-model="simFold" class="input">
            <option value="2">{{ $t('ai.fold', { n: 2 }) }}</option>
            <option value="3">{{ $t('ai.fold', { n: 3 }) }}</option>
            <option value="4">{{ $t('ai.fold', { n: 4 }) }}</option>
          </select>
        </div>
        <div v-if="simStrategy === 'custom'" class="grid gap-2 sm:grid-cols-3">
          <select v-model="simRisk" class="input">
            <option value="1">{{ $t('ai.safest') }}</option>
            <option value="2">{{ $t('ai.safe') }}</option>
            <option value="3">{{ $t('ai.balanced') }}</option>
            <option value="4">{{ $t('ai.risky') }}</option>
            <option value="5">{{ $t('ai.riskiest') }}</option>
          </select>
          <select v-model="simMarket" class="input">
            <option value="ALL">{{ $t('common.all') }}</option>
            <option value="OUTCOME">{{ $t('markets.outcome') }}</option>
            <option value="OU">{{ $t('match.over25') }}</option>
            <option value="BTTS">{{ $t('match.bttsYes') }}</option>
          </select>
          <select v-model="simLegs" class="input">
            <option value="2">{{ $t('ai.fold', { n: 2 }) }}</option>
            <option value="3">{{ $t('ai.fold', { n: 3 }) }}</option>
            <option value="4">{{ $t('ai.fold', { n: 4 }) }}</option>
          </select>
        </div>
        <button type="button" class="btn btn-primary" :disabled="!simStakeValid" @click="runSimulation">
          {{ $t('bets.run') }}
        </button>
      </section>

      <template v-if="simResults">
        <section v-if="simSummary" class="card grid grid-cols-3 gap-2 p-3 text-center">
          <div>
            <p class="text-[10px] uppercase tracking-wide muted">{{ $t('bets.profit') }}</p>
            <p class="text-lg font-black tabular" :class="profitClass(simSummary.profit)">
              {{ signedMoney(simSummary.profit) }}
            </p>
          </div>
          <div class="border-x border-[var(--line)]">
            <p class="text-[10px] uppercase tracking-wide muted">{{ $t('bets.wonBets') }}</p>
            <p class="text-lg font-black tabular">{{ simSummary.won }}/{{ simSummary.settled }}</p>
          </div>
          <div>
            <p class="text-[10px] uppercase tracking-wide muted">{{ $t('bets.roi') }}</p>
            <p class="text-lg font-black tabular">{{ simSummary.roi == null ? '—' : fmtPct(simSummary.roi) }}</p>
          </div>
        </section>

        <EmptyState v-if="!simResults.length" :title="$t('bets.noSimulation')" />
        <div v-else class="space-y-1.5">
          <article v-for="(row, index) in simResults" :key="`${row.date}-${index}`" class="card flex items-center gap-2 px-3 py-2">
            <span class="text-[10px] muted">{{ row.date.slice(5) }}</span>
            <span class="min-w-0 flex-1 truncate text-[11px]">{{ row.label }}</span>
            <Pill :variant="outcomeVariant(row.outcome)">{{ $t(`common.${row.outcome.toLowerCase()}`) }}</Pill>
            <span class="text-[11px] font-semibold tabular">{{ fmtOdds(row.odds) }}</span>
            <span class="text-[11px] font-black tabular" :class="profitClass(betProfit(row.stake, row.odds, row.outcome))">
              {{ signedMoney(betProfit(row.stake, row.odds, row.outcome)) }}
            </span>
          </article>
        </div>
      </template>
    </template>

    <p v-if="added" class="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6">
      {{ $t('bets.betAdded') }}
    </p>

    <Modal v-if="showAdd" :title="$t('bets.addBet')" @close="showAdd = false">
      <div class="space-y-3">
        <label class="block text-xs font-semibold">
          {{ $t('bets.label') }}
          <input v-model="manual.label" class="input mt-1" type="text" placeholder="Team A v Team B" />
        </label>
        <div class="grid grid-cols-2 gap-2">
          <label class="block text-xs font-semibold">
            {{ $t('bets.date') }}
            <input v-model="manual.date" class="input mt-1" type="date" />
          </label>
          <label class="block text-xs font-semibold">
            {{ $t('bets.type') }}
            <select v-model="manual.type" class="input mt-1">
              <option v-for="type in betTypes" :key="type" :value="type">
                {{ $t(marketLabelKey(type)) }}
              </option>
            </select>
          </label>
          <label class="block text-xs font-semibold">
            {{ $t('bets.oddsLabel') }}
            <input v-model.number="manual.odds" class="input mt-1" type="number" min="1.01" step="0.01" />
          </label>
          <label class="block text-xs font-semibold">
            {{ $t('bets.stake') }}
            <input v-model.number="manual.stake" class="input mt-1" type="number" min="1" step="1" />
          </label>
        </div>
        <p v-if="manual.label.trim() && !manualValid" class="text-[11px] text-rose-600">
          {{ $t('bets.invalidStake') }}
        </p>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <button type="button" class="btn btn-ghost" @click="showAdd = false">{{ $t('common.cancel') }}</button>
          <button type="button" class="btn btn-primary" :disabled="!manualValid" @click="submitManual">
            {{ $t('bets.register') }}
          </button>
        </div>
      </template>
    </Modal>

    <AdSlot slot="bets" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, ChevronUp, RefreshCw } from '@lucide/vue'
import { getBotLedger } from '@/api/client'
import LockedCard from '@/components/LockedCard.vue'
import { openReward, unlockedToday } from '@/lib/unlock'
import type { BotStrategy, BotStrategyBet } from '@/api/types'
import { buildRobotLedger, type RobotBet } from '@/lib/robot'
import { addDays, fmtMoney, fmtOdds, fmtSignedMoney, formatDate, isoDate, todayIso } from '@/lib/format'

const { t, locale } = useI18n()

const strategy = ref<BotStrategy | null>(null)
const loading = ref(false)
const error = ref(false)
const expanded = ref<Set<string>>(new Set())

const START_KEY = 'robot_start'
const DATE_KEY = 'robot_start_date'

function readNumber(key: string, fallback: number): number {
  const raw = localStorage.getItem(key)
  const value = raw ? Number(raw) : NaN
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const startValue = ref(readNumber(START_KEY, 100))
const startText = ref(String(startValue.value))
const defaultStartDate = () => isoDate(addDays(new Date(), -6))
const startDate = ref(localStorage.getItem(DATE_KEY) || defaultStartDate())
const earliestDay = ref('')

const firstDay = computed(() => {
  const days = Object.keys(strategy.value?.days ?? {})
  return days.length ? days.sort()[0] : ''
})

const effectiveStart = computed(() => startDate.value || defaultStartDate())

const ledger = computed(() =>
  buildRobotLedger(strategy.value, startValue.value, effectiveStart.value, todayIso()),
)

const sortedDays = computed(() => [...ledger.value.days].reverse())

watch(startValue, (value) => localStorage.setItem(START_KEY, String(value)))

function commitStart() {
  const value = Number(startText.value.replace(',', '.'))
  if (Number.isFinite(value) && value > 0) {
    startValue.value = value
  } else {
    startText.value = String(startValue.value)
  }
}

function toggle(date: string) {
  const next = new Set(expanded.value)
  if (next.has(date)) next.delete(date)
  else next.add(date)
  expanded.value = next
}

function marketLabel(bet: RobotBet | BotStrategyBet): string {
  switch ((bet as { market?: string }).market) {
    case 'HOME_WIN':
      return t('robot.marketHome')
    case 'DRAW':
      return t('robot.marketDraw')
    case 'AWAY_WIN':
      return t('robot.marketAway')
    case 'OVER_2.5':
      return t('robot.marketOver')
    case 'DNB_HOME':
      return t('robot.marketDnbHome')
    case 'DNB_AWAY':
      return t('robot.marketDnbAway')
    default:
      return (bet as { market?: string }).market ?? ''
  }
}

function money(value: number): string {
  return fmtMoney(value, 'EUR', locale.value)
}

function signed(value: number): string {
  return fmtSignedMoney(value, 'EUR', locale.value)
}

function dateLabel(iso: string): string {
  return formatDate(iso, locale.value, { weekday: 'short', day: 'numeric', month: 'short' })
}

function dotClass(outcome: string): string {
  if (outcome === 'WON') return 'bg-emerald-500'
  if (outcome === 'LOST') return 'bg-rose-500'
  return 'bg-slate-300 dark:bg-slate-600'
}

let loadSeq = 0
async function load() {
  const seq = ++loadSeq
  loading.value = true
  error.value = false
  try {
    const response = await getBotLedger(effectiveStart.value, todayIso())
    if (seq !== loadSeq) return
    strategy.value = response.strategy ?? null
    if (response.start) earliestDay.value = response.start
  } catch {
    if (seq !== loadSeq) return
    error.value = true
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

watch(
  [startDate, unlockedToday],
  ([date, unlocked]) => {
    localStorage.setItem(DATE_KEY, date)
    if (unlocked) void load()
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-3">
    <header class="flex items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-black tracking-tight">{{ t('robot.title') }}</h1>
        <p class="text-xs muted">{{ t('robot.subtitle') }}</p>
      </div>
      <button class="btn-ghost inline-flex items-center gap-1.5 text-xs" :disabled="loading" @click="load">
        <RefreshCw :size="14" :class="{ 'animate-spin': loading }" />
        {{ t('robot.retry') }}
      </button>
    </header>

    <LockedCard
      v-if="!unlockedToday"
      :title="t('unlock.robotTitle')"
      :message="t('unlock.robotMessage')"
      :button="t('unlock.button')"
      @unlock="openReward"
    />

    <template v-if="unlockedToday">
    <section class="card grid gap-3 p-3 sm:grid-cols-2">
      <label class="flex flex-col gap-1 text-xs font-semibold">
        {{ t('robot.startValue') }}
        <input
          v-model="startText"
          class="input tabular"
          inputmode="decimal"
          @change="commitStart"
          @blur="commitStart"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs font-semibold">
        {{ t('robot.startDate') }}
        <input
          v-model="startDate"
          type="date"
          class="input tabular"
          :max="todayIso()"
          :min="earliestDay || firstDay"
        />
      </label>
    </section>

    <section class="card grid grid-cols-3 gap-2 p-3">
      <div class="text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ t('robot.currentValue') }}</p>
        <p class="text-xl font-black tabular">{{ money(ledger.finalBalance) }}</p>
      </div>
      <div class="border-x border-[var(--line)] text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ t('robot.profit') }}</p>
        <p
          class="text-xl font-black tabular"
          :class="ledger.profit >= 0 ? 'text-brand-700 dark:text-brand-300' : 'text-rose-600 dark:text-rose-400'"
        >
          {{ signed(ledger.profit) }}
        </p>
      </div>
      <div class="text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ t('robot.roi') }}</p>
        <p
          class="text-xl font-black tabular"
          :class="ledger.roi >= 0 ? 'text-brand-700 dark:text-brand-300' : 'text-rose-600 dark:text-rose-400'"
        >
          {{ ledger.roi >= 0 ? '+' : '' }}{{ ledger.roi.toFixed(1) }}%
        </p>
      </div>
    </section>

    <section class="card grid grid-cols-2 gap-2 p-3">
      <div class="text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ t('robot.bets') }}</p>
        <p class="text-xl font-black tabular">{{ ledger.bets }}</p>
      </div>
      <div class="border-l border-[var(--line)] text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ t('robot.record') }}</p>
        <p class="text-xl font-black tabular">{{ ledger.wins }}/{{ ledger.settled }}</p>
      </div>
    </section>

    <p v-if="loading && !sortedDays.length" class="text-center text-xs muted">{{ t('robot.loading') }}</p>
    <div v-else-if="error" class="card p-4 text-center text-xs">
      <p class="mb-2">{{ t('robot.error') }}</p>
      <button class="btn-primary text-xs" @click="load">{{ t('robot.retry') }}</button>
    </div>
    <p v-else-if="!sortedDays.length" class="text-center text-xs muted">{{ t('robot.empty') }}</p>

    <section v-else class="space-y-2">
      <article v-for="day in sortedDays" :key="day.date" class="card overflow-hidden">
        <button
          class="flex w-full items-center gap-2 px-3 py-2.5 text-left"
          :aria-expanded="expanded.has(day.date)"
          @click="toggle(day.date)"
        >
          <span class="min-w-0 flex-1 truncate text-xs font-bold">{{ dateLabel(day.date) }}</span>
          <span class="text-[10px] muted tabular">{{ t('robot.dayRecord', { won: day.won, settled: day.won + day.lost }) }}</span>
          <span class="flex items-center gap-1">
            <span
              v-for="(bet, index) in day.bets.slice(0, 8)"
              :key="index"
              class="inline-block h-2 w-2 rounded-full"
              :class="dotClass(bet.outcome)"
            />
          </span>
          <ChevronUp v-if="expanded.has(day.date)" :size="14" class="muted" />
          <ChevronDown v-else :size="14" class="muted" />
          <span class="w-20 text-right">
            <span
              class="block text-xs font-bold tabular"
              :class="day.profit >= 0 ? 'text-brand-700 dark:text-brand-300' : 'text-rose-600 dark:text-rose-400'"
            >
              {{ signed(day.profit) }}
            </span>
            <span class="block text-[10px] muted tabular">{{ money(day.balance) }}</span>
          </span>
        </button>

        <div v-if="expanded.has(day.date)" class="border-t border-[var(--line)]">
          <div
            v-for="(bet, index) in day.bets"
            :key="index"
            class="flex items-center gap-2 px-3 py-2 text-xs"
          >
            <span class="inline-block h-2 w-2 shrink-0 rounded-full" :class="dotClass(bet.outcome)" />
            <span class="min-w-0 flex-1">
              <span class="block truncate">{{ bet.label }}</span>
              <span class="block text-[10px] muted">{{ marketLabel(bet) }} @ {{ fmtOdds(bet.odds) }}</span>
            </span>
            <span
              class="text-xs font-semibold tabular"
              :class="bet.profit >= 0 ? 'text-brand-700 dark:text-brand-300' : 'text-rose-600 dark:text-rose-400'"
            >
              {{ signed(bet.profit) }}
            </span>
          </div>
        </div>
      </article>
    </section>

    <p class="text-[10px] muted">{{ t('robot.note') }}</p>
    </template>
  </div>
</template>

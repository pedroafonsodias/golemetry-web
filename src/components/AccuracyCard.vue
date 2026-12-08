<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/api/types'
import { accuracyOf, type AccuracyStats } from '@/lib/model'
import { addDays, isoDate, localeFor } from '@/lib/format'
import { settings } from '@/store'

const props = defineProps<{
  yesterday: Prediction[]
  week: Prediction[]
  topHistory: Record<string, Prediction[]>
}>()

const yesterdayStats = computed(() => accuracyOf(props.yesterday, 0.5))
const weekStats = computed(() => accuracyOf(props.week, 0.5))

const locale = computed(() => localeFor(settings.lang))
const weekdayFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { weekday: 'short' }),
)
const dateFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }),
)

const daily = computed(() => {
  const today = new Date()
  const byDate = new Map<string, Prediction[]>()
  for (const prediction of props.week) {
    const list = byDate.get(prediction.date) ?? []
    list.push(prediction)
    byDate.set(prediction.date, list)
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, -(index + 1))
    const key = isoDate(date)
    return {
      key,
      weekday: weekdayFormatter.value.format(date),
      dateLabel: dateFormatter.value.format(date),
      all: accuracyOf(byDate.get(key) ?? [], 0.5),
      top: accuracyOf(props.topHistory[key] ?? []),
    }
  }).reverse()
})

// The Android card sums each day's canonical Top 5 rather than ranking the
// whole week, so the header always matches the Top 5 tab.
const weekTop5 = computed<AccuracyStats>(() => {
  let correct = 0
  let settled = 0
  for (const day of daily.value) {
    correct += day.top.correct
    settled += day.top.settled
  }
  return {
    correct,
    settled,
    percent: settled > 0 ? Math.round((correct * 100) / settled) : null,
  }
})

function percentText(stats: AccuracyStats): string {
  return stats.percent == null ? '—' : `${stats.percent}%`
}

function barHeight(value: number | null): number {
  return value == null ? 3 : 4 + (26 * value) / 100
}

function barColor(value: number | null): string {
  return value == null ? 'var(--surface-container-highest)' : 'var(--success)'
}
</script>

<template>
  <article class="card p-4">
    <h2 class="text-sm font-bold">{{ $t('home.accuracy') }}</h2>
    <p class="text-[9px] leading-tight muted">{{ $t('home.floorNote') }}</p>

    <div class="mt-2 flex items-stretch">
      <div class="min-w-0 flex-1">
        <p class="truncate text-[11px] muted">{{ $t('home.yesterday') }}</p>
        <p class="mt-0.5 text-2xl font-bold leading-none text-primary tabular">
          {{ percentText(yesterdayStats) }}
        </p>
        <p class="mt-1 truncate text-[10px] muted">
          {{
            yesterdayStats.settled > 0
              ? $t('home.correctCount', {
                  correct: yesterdayStats.correct,
                  settled: yesterdayStats.settled,
                })
              : $t('home.noResults')
          }}
        </p>
      </div>
      <div class="mx-3 h-11 w-px shrink-0 bg-[var(--outline-variant)]" />
      <div class="min-w-0 flex-1 pl-0.5">
        <p class="truncate text-[11px] muted">{{ $t('home.last7') }}</p>
        <p class="mt-0.5 text-2xl font-bold leading-none text-primary tabular">
          {{ percentText(weekStats) }}
        </p>
        <p class="mt-1 truncate text-[10px] muted">
          {{
            weekStats.settled > 0
              ? $t('home.correctCount', {
                  correct: weekStats.correct,
                  settled: weekStats.settled,
                })
              : $t('home.noResults')
          }}
        </p>
      </div>
      <div class="mx-3 h-11 w-px shrink-0 bg-[var(--outline-variant)]" />
      <div class="min-w-0 flex-1 pl-0.5">
        <p class="truncate text-[11px] muted">{{ $t('home.top5') }}</p>
        <p class="mt-0.5 text-2xl font-bold leading-none text-primary tabular">
          {{ percentText(weekTop5) }}
        </p>
        <p class="mt-1 truncate text-[10px] muted">
          {{
            weekTop5.settled > 0
              ? $t('home.correctCount', {
                  correct: weekTop5.correct,
                  settled: weekTop5.settled,
                })
              : $t('home.noResults')
          }}
        </p>
      </div>
    </div>

    <div class="mt-3 flex items-center">
      <span class="flex-1 text-[11px] muted">{{ $t('home.dailyLabel') }}</span>
      <span class="inline-flex items-center gap-1">
        <span class="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
        <span class="text-[9px] muted">{{ $t('home.legendAll') }}</span>
      </span>
      <span class="ml-2 inline-flex items-center gap-1">
        <span class="h-1.5 w-1.5 rounded-full bg-[var(--secondary)]" />
        <span class="text-[9px] muted">{{ $t('home.legendTop5') }}</span>
      </span>
    </div>

    <div class="mt-1.5 flex w-full gap-1">
      <div
        v-for="day in daily"
        :key="day.key"
        class="flex min-w-0 flex-1 flex-col items-center"
      >
        <div class="flex gap-[2px]">
          <span class="text-[8px] font-bold tabular" :style="{ color: 'var(--success)' }">
            {{ day.all.percent ?? '–' }}
          </span>
          <span class="text-[8px] font-bold tabular" :style="{ color: 'var(--secondary)' }">
            {{ day.top.percent ?? '–' }}
          </span>
        </div>
        <div class="mt-0.5 flex h-[30px] items-end gap-[2px]">
          <span
            class="w-[6px] rounded-[3px]"
            :style="{
              height: `${barHeight(day.all.percent)}px`,
              background: barColor(day.all.percent),
            }"
          />
          <span
            class="w-[6px] rounded-[3px]"
            :style="{
              height: `${barHeight(day.top.percent)}px`,
              background: day.top.percent == null ? 'var(--surface-container-highest)' : 'var(--secondary)',
            }"
          />
        </div>
        <span class="mt-0.5 max-w-full truncate text-[9px] leading-[10px] muted">
          {{ day.weekday }}
        </span>
        <span class="max-w-full truncate text-[7px] leading-[8px] muted">
          {{ day.dateLabel }}
        </span>
      </div>
    </div>
  </article>
</template>

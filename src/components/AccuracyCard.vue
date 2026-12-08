<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/api/types'
import { accuracyOf, top5Record } from '@/lib/model'
import { addDays, isoDate } from '@/lib/format'

const props = defineProps<{
  yesterday: Prediction[]
  week: Prediction[]
  topHistory: Record<string, Prediction[]>
}>()

const yesterdayStats = computed(() => accuracyOf(props.yesterday, 0.5))
const weekStats = computed(() => accuracyOf(props.week, 0.5))
const topRecord = computed(() => top5Record(props.topHistory))

const daily = computed(() => {
  const today = new Date()
  const byDate = new Map<string, Prediction[]>()
  for (const p of props.week) {
    const list = byDate.get(p.date) ?? []
    list.push(p)
    byDate.set(p.date, list)
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, -(index + 1))
    const key = isoDate(date)
    const all = accuracyOf(byDate.get(key) ?? [], 0.5)
    const top = accuracyOf(props.topHistory[key] ?? [])
    return {
      key,
      weekday: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
      all,
      top,
    }
  }).reverse()
})

function pct(value: number | null) {
  return value == null ? 0 : Math.max(3, value)
}
</script>

<template>
  <article class="card p-4">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-bold">{{ $t('home.accuracy') }}</h2>
      <span class="text-[10px] muted">{{ $t('home.last7') }}</span>
    </div>

    <div class="mt-3 grid grid-cols-3 gap-2">
      <div class="rounded-xl bg-slate-50 px-2 py-2 dark:bg-slate-800/50">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('home.yesterday') }}</p>
        <p class="mt-1 text-2xl font-black leading-none tabular">
          {{ yesterdayStats.percent ?? '—' }}<span class="text-sm">%</span>
        </p>
        <p class="mt-1 text-[10px] muted tabular">
          {{ yesterdayStats.correct }}/{{ yesterdayStats.settled }}
        </p>
      </div>
      <div class="rounded-xl bg-slate-50 px-2 py-2 dark:bg-slate-800/50">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('home.last7') }}</p>
        <p class="mt-1 text-2xl font-black leading-none tabular">
          {{ weekStats.percent ?? '—' }}<span class="text-sm">%</span>
        </p>
        <p class="mt-1 text-[10px] muted tabular">{{ weekStats.correct }}/{{ weekStats.settled }}</p>
      </div>
      <div class="rounded-xl bg-brand-50 px-2 py-2 dark:bg-brand-900/30">
        <p class="text-[10px] font-semibold uppercase tracking-wide text-brand-800 dark:text-brand-200">
          {{ $t('home.top5') }}
        </p>
        <p class="mt-1 text-2xl font-black leading-none tabular text-brand-800 dark:text-brand-200">
          {{ topRecord.percent ?? '—' }}<span class="text-sm">%</span>
        </p>
        <p class="mt-1 text-[10px] text-brand-700/80 dark:text-brand-300/80 tabular">
          {{ topRecord.won }}/{{ topRecord.settled }}
        </p>
      </div>
    </div>

    <div class="mt-4 flex h-20 items-end justify-between gap-1.5">
      <div v-for="day in daily" :key="day.key" class="flex min-w-0 flex-1 flex-col items-center gap-1">
        <div class="flex h-16 w-full items-end justify-center gap-0.5">
          <div
            class="w-1/3 rounded-t bg-brand-500/80"
            :style="{ height: `${pct(day.all.percent)}%` }"
            :title="`${day.key}: ${day.all.percent ?? '—'}% (${day.all.correct}/${day.all.settled})`"
          />
          <div
            class="w-1/3 rounded-t bg-amber-400"
            :style="{ height: `${pct(day.top.percent)}%` }"
            :title="`Top 5 ${day.key}: ${day.top.percent ?? '—'}% (${day.top.correct}/${day.top.settled})`"
          />
        </div>
        <span class="text-[9px] font-semibold uppercase muted">{{ day.weekday }}</span>
      </div>
    </div>

    <div class="mt-2 flex items-center justify-between text-[10px] muted">
      <span class="inline-flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-brand-500/80" /> {{ $t('common.all') }}
      </span>
      <span class="inline-flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-amber-400" /> {{ $t('home.top5') }}
      </span>
      <span class="tabular">
        {{ topRecord.days }} {{ $t('top5.days') }} · {{ topRecord.won }}/{{ topRecord.settled }}
      </span>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarDays } from '@lucide/vue'
import { addDays, isoDate, localeFor, todayIso } from '@/lib/format'
import { settings } from '@/store'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const calendar = ref<HTMLInputElement>()

const days = computed(() => {
  const today = new Date()
  return Array.from({ length: 11 }, (_, index) => {
    const date = addDays(today, index - 4)
    return {
      iso: isoDate(date),
      weekday: date.toLocaleDateString(localeFor(settings.lang), { weekday: 'short' }),
      day: date.getDate(),
      isToday: isoDate(date) === todayIso(),
    }
  })
})

function openCalendar() {
  const input = calendar.value
  if (!input) return
  try {
    if (typeof input.showPicker === 'function') input.showPicker()
    else input.click()
  } catch {
    input.click()
  }
}

function select(value: string) {
  if (value) emit('update:modelValue', value)
}
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="flex flex-1 gap-1.5 overflow-x-auto no-scrollbar">
      <button
        v-for="day in days"
        :key="day.iso"
        type="button"
        :aria-pressed="modelValue === day.iso"
        :aria-label="day.isToday ? $t('common.today') : `${day.weekday} ${day.day}`"
        class="flex min-w-[52px] shrink-0 flex-col items-center rounded-xl border px-2 py-1.5 transition-colors"
        :class="
          modelValue === day.iso
            ? 'border-primary bg-primary text-on-primary'
            : 'border-[var(--line)] bg-[var(--card)] text-slate-600 hover:border-brand-300 dark:text-slate-300'
        "
        @click="select(day.iso)"
      >
        <span class="text-[10px] font-semibold uppercase tracking-wide opacity-80">
          {{ day.isToday ? $t('common.today') : day.weekday }}
        </span>
        <span class="text-base font-bold leading-tight tabular">{{ day.day }}</span>
      </button>
    </div>
    <button
      type="button"
      class="btn btn-ghost shrink-0 !px-2.5"
      :aria-label="$t('common.calendar')"
      @click="openCalendar"
    >
      <CalendarDays :size="17" />
    </button>
    <input
      ref="calendar"
      type="date"
      class="sr-only"
      :value="modelValue"
      @change="select(($event.target as HTMLInputElement).value)"
    />
  </div>
</template>

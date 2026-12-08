<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/api/types'
import { hasFinished, hasStarted, isVoid } from '@/lib/model'
import Pill from './Pill.vue'

const props = defineProps<{ prediction: Prediction }>()

const state = computed(() => {
  if (isVoid(props.prediction)) return 'postponed'
  if (hasFinished(props.prediction)) return 'finished'
  if (hasStarted(props.prediction)) return 'live'
  return 'scheduled'
})

const label = computed(() => {
  if (state.value === 'live') return props.prediction.matchStatusLong || props.prediction.matchStatus || 'Live'
  return ''
})
</script>

<template>
  <Pill v-if="state === 'live'" variant="danger">
    <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
    {{ label || $t('common.live') }}
  </Pill>
  <Pill v-else-if="state === 'finished'" variant="neutral">{{ $t('common.finished') }}</Pill>
  <Pill v-else-if="state === 'postponed'" variant="warning">{{ $t('common.postponed') }}</Pill>
  <span v-else class="text-xs font-semibold muted">{{ props.prediction.datetime?.slice(11, 16) || 'TBD' }}</span>
</template>

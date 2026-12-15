<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/api/types'
import { displayMatchState, kickoffTime } from '@/lib/model'
import Pill from './Pill.vue'

const props = defineProps<{ prediction: Prediction }>()

const state = computed(() => displayMatchState(props.prediction))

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
  <Pill v-else-if="state === 'cancelled'" variant="danger">{{ $t('common.cancelled') }}</Pill>
  <Pill v-else-if="state === 'abandoned'" variant="warning">{{ $t('common.abandoned') }}</Pill>
  <Pill v-else-if="state === 'suspended'" variant="warning">{{ $t('common.suspended') }}</Pill>
  <Pill v-else-if="state === 'awarded'" variant="neutral">{{ $t('common.awarded') }}</Pill>
  <span v-else class="text-xs font-semibold muted">{{ kickoffTime(props.prediction) }}</span>
</template>

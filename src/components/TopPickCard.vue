<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/api/types'
import {
  hasFinished,
  isPredictionCorrect,
  predictionLabel,
  scoreOrXg,
} from '@/lib/model'
import CountryFlag from './CountryFlag.vue'
import Pill from './Pill.vue'
import TeamLogo from './TeamLogo.vue'

const props = defineProps<{ prediction: Prediction; rank: number }>()
const emit = defineEmits<{ open: [] }>()

const correct = computed(() => isPredictionCorrect(props.prediction))
const label = computed(() => predictionLabel(props.prediction))
const finished = computed(() => hasFinished(props.prediction))
</script>

<template>
  <article
    class="card card-hover cursor-pointer px-3 py-2.5"
    role="button"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter="emit('open')"
  >
    <div class="flex items-center gap-2">
      <span
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-black text-white"
      >
        #{{ rank }}
      </span>
      <span class="min-w-0 flex-1 truncate text-[11px] muted">
        <CountryFlag :code="prediction.countryCode" :name="prediction.country" :size="10" class="mr-1 align-[-1px]" />
        {{ prediction.league }} · {{ prediction.datetime?.slice(11, 16) || prediction.date }}
      </span>
      <Pill variant="brand">{{ label }} · {{ Math.round((prediction.confidence ?? 0) * 100) }}%</Pill>
    </div>

    <div class="mt-2 flex items-center gap-2">
      <TeamLogo :id="prediction.homeTeamId" :name="prediction.homeTeam" :size="26" />
      <span class="min-w-0 flex-1 truncate text-sm font-bold">{{ prediction.homeTeam }}</span>
      <span v-if="finished" class="tabular text-sm font-black">
        {{ prediction.homeGoals ?? prediction.homeScore ?? '–' }}
      </span>
    </div>
    <div class="mt-1 flex items-center gap-2">
      <TeamLogo :id="prediction.awayTeamId" :name="prediction.awayTeam" :size="26" />
      <span class="min-w-0 flex-1 truncate text-sm font-bold">{{ prediction.awayTeam }}</span>
      <span v-if="finished" class="tabular text-sm font-black">
        {{ prediction.awayGoals ?? prediction.awayScore ?? '–' }}
      </span>
    </div>

    <div class="mt-2 flex items-center gap-2">
      <Pill v-if="correct === true" variant="success">{{ $t('common.correct') }}</Pill>
      <Pill v-else-if="correct === false" variant="danger">{{ $t('common.wrong') }}</Pill>
      <Pill v-if="prediction.backfilled" variant="warning">{{ $t('match.backfilled') }}</Pill>
      <span v-if="finished" class="ml-auto text-[11px] muted tabular">{{ scoreOrXg(prediction) }}</span>
    </div>
  </article>
</template>
